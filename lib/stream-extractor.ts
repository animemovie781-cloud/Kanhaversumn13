import crypto from 'node:crypto';
import {
  detectStreamFormat,
  sanitizeUrl,
  type StreamFormat,
} from './mirrorbox-utils';

export const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const PROXY_BASE = '/api/hls-proxy';
export const MASTER_BASE = '/api/hls-master';

const MAX_ALLOWED_HOSTS = 350;
const PINNED_HOSTS = [
  'vidara.to',
  'vidara.so',
  'ravok.buzz',
  'blakiteapi.xyz',
  'blakite.com',
  'hugh.cdn.rumble.cloud',
];

// Verified streaming CDN hostnames/suffixes (always checked AFTER parseSafeHttpsUrl)
// Ensures playback works across cold/stateless Vercel serverless instances even when
// STREAM_PROXY_SECRET is not explicitly configured.
const ALLOWED_MEDIA_CDN_SUFFIXES = [
  'ravok.buzz',
  'vidara.to',
  'vidara.so',
  'blakiteapi.xyz',
  'blakite.com',
  'rumble.cloud',
  'vmpx.online',
  'vmbox.space',
  'vidmoly.me',
  'vidmoly.biz',
  'vidmoly.net',
  'vidmoly.to',
  'jakcminasi.workers.dev',
  'theneozen.com',
  'filesforever.link',
  'mysubsplay.com',
  'crystaldrift.world',
  'emeralddrift.world',
  'voe.sx',
  'voe-unblock.com',
  'voeunblock.com',
  'streamwish.com',
  'swishsrv.com',
  'filemoon.sx',
  'filemoon.to',
  'filemoon.in',
  'filemoon.wf',
  'doodstream.com',
  'doodcdn.io',
  'dood.to',
  'ds2play.com',
  'mixdrop.ag',
  'mixdrop.co',
  'mp4upload.com',
  'lulustream.com',
  'luluvdo.com',
  'luluvid.com',
];

const DEFAULT_REFERERS = [
  'https://vidara.to/',
  'https://vidara.so/',
  'https://ravok.buzz/',
  'https://blakiteapi.xyz/',
  'https://blakite.com/',
  'https://vidmoly.biz/',
  'https://vidmoly.net/',
  'https://vidmoly.me/',
  'https://vidmoly.to/',
  'https://rubystm.com/',
  'https://rubyvod.com/',
  'https://streamruby.com/',
  'https://voe.sx/',
  'https://tooniboy.xyz/',
  'https://toonstream.us/',
  'https://animesalt.cx/',
  'https://desidubanime.me/',
  'https://anikoto.cz/',
  'https://streamwish.com/',
  'https://cybervynx.com/',
  'https://earnvids.com/',
  'https://vidhide.com/',
  'https://filemoon.sx/',
  'https://lulustream.com/',
  'https://luluvdo.com/',
  'https://doodstream.com/',
  'https://dood.to/',
  'https://ds2play.com/',
  'https://mixdrop.ag/',
  'https://mixdrop.co/',
  'https://streamtape.com/',
  'https://mp4upload.com/',
  'https://megaplay.buzz/',
  'https://vidtube.site/',
  'https://filesforever.link/',
  'https://pro.theneozen.com/',
  'https://abyssplayer.com/',
  'https://player.abyssplayer.com/',
  'https://cloudy.upns.one/',
  'https://upnshare.com/',
  'https://rpmshare.com/',
];

const MAX_SYNTHETIC_PLAYLISTS = 350;
const SYNTHETIC_TTL_MS = 30 * 60 * 1000;

interface SyntheticEntry {
  text: string;
  expiresAt: number;
}

interface ExtractorRegistry {
  allowedMediaHosts: Set<string>;
  allowedReferers: Set<string>;
  syntheticPlaylists: Map<string, SyntheticEntry>;
}

const globalForExtractor = globalThis as unknown as {
  __mirrorboxExtractorRegistry?: ExtractorRegistry;
};

function getRegistry(): ExtractorRegistry {
  if (!globalForExtractor.__mirrorboxExtractorRegistry) {
    globalForExtractor.__mirrorboxExtractorRegistry = {
      allowedMediaHosts: new Set<string>(PINNED_HOSTS),
      allowedReferers: new Set<string>(DEFAULT_REFERERS),
      syntheticPlaylists: new Map<string, SyntheticEntry>(),
    };
  }
  return globalForExtractor.__mirrorboxExtractorRegistry;
}

export interface ExtractedSubtitle {
  label: string;
  lang: string;
  directUrl: string;
  url: string;
}

export interface ExtractedQuality {
  label: string;
  height: number;
  directUrl: string;
  url: string;
}

export type ExtractedStreamType = 'hls' | 'dash' | 'mp4' | 'webm' | 'mkv';

export interface ExtractedStream {
  name: string;
  server: string;
  host: string;
  type: ExtractedStreamType;
  format: StreamFormat;
  directUrl: string;
  proxyUrl: string;
  originalUrl: string;
  language?: string;
  source?: string;
  thumbnail: string;
  subtitles: ExtractedSubtitle[];
  qualities?: ExtractedQuality[];
}

export interface ExtractorInputServer {
  server?: string;
  name?: string;
  link?: string;
  url?: string;
  language?: string;
  source?: string;
}

export interface ExtractorServerReport {
  server: string;
  originalUrl: string;
  host: string;
  status: 'extracted' | 'direct' | 'embed_fallback';
  format: StreamFormat;
  name?: string;
  source?: string;
  reason?: string;
}

export interface ExtractorBatchStats {
  total: number;
  extracted: number;
  direct: number;
  fallback: number;
  byFormat: {
    hls: number;
    dash: number;
    mp4: number;
    webm: number;
    mkv: number;
  };
}

export interface ExtractorBatchResult {
  sources: ExtractedStream[];
  results: ExtractorServerReport[];
  stats: ExtractorBatchStats;
}

const IP_LITERAL_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export function isBlockedHostname(hostname: string): boolean {
  const host = (hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.includes(':') ||
    IP_LITERAL_REGEX.test(host)
  ) {
    return true;
  }
  return false;
}

export function parseSafeHttpUrl(rawUrl?: string | null): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const trimmed = rawUrl.trim();
    const normalized = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443' && parsed.port !== '80') {
      return null;
    }
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseSafeHttpsUrl(rawUrl?: string | null): URL | null {
  const parsed = parseSafeHttpUrl(rawUrl);
  if (!parsed || parsed.protocol !== 'https:') return null;
  if (parsed.port && parsed.port !== '443') return null;
  return parsed;
}

const MAX_INLINE_PLAYLIST_BYTES = 16384;

function getConfiguredProxySecret(): string {
  return (process.env.STREAM_PROXY_SECRET || '').trim();
}

export function signProxyUrl(rawUrl: string): string {
  const secret = getConfiguredProxySecret();
  if (!secret || !rawUrl) return '';
  return crypto
    .createHmac('sha256', secret)
    .update(rawUrl)
    .digest('base64url')
    .slice(0, 22);
}

export function verifyProxySignature(
  rawUrl: string,
  sig?: string | null
): boolean {
  const secret = getConfiguredProxySecret();
  if (!secret || !sig || !rawUrl) return false;
  const expected = signProxyUrl(rawUrl);
  if (!expected || sig.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(sig, 'utf8'),
      Buffer.from(expected, 'utf8')
    );
  } catch {
    return false;
  }
}

export function encodeInlinePlaylist(m3u8Text: string): string {
  return Buffer.from(m3u8Text, 'utf8').toString('base64url');
}

export function decodeInlinePlaylist(encoded?: string | null): string | null {
  if (!encoded || typeof encoded !== 'string') return null;
  if (encoded.length > MAX_INLINE_PLAYLIST_BYTES) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const text = Buffer.from(encoded, 'base64url').toString('utf8');
    if (!text.startsWith('#EXTM3U')) return null;
    const lines = text.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('#')) {
        if (!/^#EXT[A-Z0-9-]+(?::.*)?$/i.test(line)) return null;
        const uriMatch = line.match(/URI="([^"]+)"/g);
        if (uriMatch) {
          for (const entry of uriMatch) {
            const inner = entry.slice(5, -1);
            if (!inner.startsWith(`${PROXY_BASE}?`)) return null;
          }
        }
        continue;
      }
      if (!line.startsWith(`${PROXY_BASE}?`)) return null;
    }
    return text;
  } catch {
    return null;
  }
}

function isAllowedCdnHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_MEDIA_CDN_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

export function storeSyntheticPlaylist(m3u8Text: string): string {
  const {syntheticPlaylists} = getRegistry();
  const id = crypto.randomBytes(12).toString('hex');
  if (syntheticPlaylists.size >= MAX_SYNTHETIC_PLAYLISTS) {
    const oldestKey = syntheticPlaylists.keys().next().value;
    if (oldestKey) syntheticPlaylists.delete(oldestKey);
  }
  syntheticPlaylists.set(id, {
    text: m3u8Text,
    expiresAt: Date.now() + SYNTHETIC_TTL_MS,
  });
  return id;
}

export function getSyntheticPlaylist(id: string): string | null {
  if (!id || !/^[a-f0-9]{24}$/.test(id)) return null;
  const {syntheticPlaylists} = getRegistry();
  const entry = syntheticPlaylists.get(id);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    syntheticPlaylists.delete(id);
    return null;
  }
  return entry.text;
}

export function registerMediaHost(rawUrl: string): boolean {
  const parsed = parseSafeHttpsUrl(rawUrl);
  if (!parsed) return false;
  const {allowedMediaHosts} = getRegistry();
  const host = parsed.hostname.toLowerCase();
  if (!allowedMediaHosts.has(host)) {
    if (allowedMediaHosts.size >= MAX_ALLOWED_HOSTS) {
      const pinnedSet = new Set(PINNED_HOSTS);
      for (const h of allowedMediaHosts) {
        if (!pinnedSet.has(h)) {
          allowedMediaHosts.delete(h);
          break;
        }
      }
    }
    allowedMediaHosts.add(host);
  }
  return true;
}

export function registerAllowedReferer(rawRef: string): string {
  const parsed = parseSafeHttpsUrl(rawRef);
  if (!parsed) return '';
  const originSlash = `${parsed.origin}/`;
  const {allowedReferers} = getRegistry();
  if (!allowedReferers.has(originSlash)) {
    if (allowedReferers.size >= MAX_ALLOWED_HOSTS) {
      const defaultSet = new Set(DEFAULT_REFERERS);
      for (const r of allowedReferers) {
        if (!defaultSet.has(r)) {
          allowedReferers.delete(r);
          break;
        }
      }
    }
    allowedReferers.add(originSlash);
  }
  return originSlash;
}

export function isAllowedMediaUrl(
  rawUrl: string,
  sig?: string | null
): boolean {
  const parsed = parseSafeHttpsUrl(rawUrl);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (getRegistry().allowedMediaHosts.has(host)) return true;
  if (isAllowedCdnHostname(host)) return true;
  if (sig && verifyProxySignature(rawUrl, sig)) return true;
  return false;
}

export function isAllowedRedirectUrl(
  nextUrl: string,
  initialUrl: string,
  initialSig?: string | null
): boolean {
  if (isAllowedMediaUrl(nextUrl)) return true;
  const nextParsed = parseSafeHttpsUrl(nextUrl);
  const initParsed = parseSafeHttpsUrl(initialUrl);
  if (!nextParsed || !initParsed) return false;
  if (initialSig && verifyProxySignature(initialUrl, initialSig)) {
    const nextParts = nextParsed.hostname.toLowerCase().split('.');
    const initParts = initParsed.hostname.toLowerCase().split('.');
    if (nextParts.length >= 2 && initParts.length >= 2) {
      const nextRoot = nextParts.slice(-2).join('.');
      const initRoot = initParts.slice(-2).join('.');
      if (nextRoot === initRoot) return true;
    }
  }
  return false;
}

export function sanitizeReferer(rawRef?: string | null): string {
  if (!rawRef || typeof rawRef !== 'string') return '';
  const {allowedReferers} = getRegistry();
  const trimmed = rawRef.trim();
  if (allowedReferers.has(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const originSlash = `${parsed.origin}/`;
    if (allowedReferers.has(originSlash)) return originSlash;
  } catch {
    // invalid referer
  }
  return '';
}

export function buildProxyUrl(
  rawUrl: string,
  referer = '',
  formatHint?: StreamFormat,
  proxyBase = PROXY_BASE
): string {
  const safeRef = sanitizeReferer(referer);
  const params = new URLSearchParams({url: rawUrl});
  if (safeRef) params.set('ref', safeRef);
  if (formatHint && formatHint !== 'embed') {
    params.set('format', formatHint);
  }
  const sig = signProxyUrl(rawUrl);
  if (sig) params.set('sig', sig);
  return `${proxyBase}?${params.toString()}`;
}

function resolveStreamUri(rawUri: string, baseUrlObj: URL): string | null {
  const trimmed = (rawUri || '').trim();
  if (!trimmed) return null;
  let resolved: URL;
  try {
    resolved = new URL(trimmed, baseUrlObj.href);
  } catch {
    return null;
  }
  if (resolved.protocol !== 'https:' || isBlockedHostname(resolved.hostname)) {
    return null;
  }
  if (resolved.username || resolved.password) return null;
  if (resolved.port && resolved.port !== '443') return null;

  // Propagate query tokens (e.g. Vidara ?token=...) to relative playlists/segments
  if (
    baseUrlObj.search &&
    !resolved.search &&
    resolved.origin === baseUrlObj.origin
  ) {
    resolved.search = baseUrlObj.search;
  }
  return resolved.href;
}

export function rewriteM3u8Playlist(
  text: string,
  baseUrl: string,
  referer = '',
  proxyBase = PROXY_BASE
): string {
  const baseUrlObj = parseSafeHttpsUrl(baseUrl);
  if (!baseUrlObj) return text;

  const lines = (text || '').split(/\r?\n/);
  const out = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;

    if (trimmed.startsWith('#')) {
      return line.replace(/URI="([^"]+)"/g, (full, uriVal) => {
        const absUrl = resolveStreamUri(uriVal, baseUrlObj);
        if (!absUrl) return full;
        registerMediaHost(absUrl);
        return `URI="${buildProxyUrl(absUrl, referer, undefined, proxyBase)}"`;
      });
    }

    const absUrl = resolveStreamUri(trimmed, baseUrlObj);
    if (!absUrl) return line;
    registerMediaHost(absUrl);
    return buildProxyUrl(absUrl, referer, undefined, proxyBase);
  });

  return out.join('\n');
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function unescapeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function rewriteMpdManifest(
  xmlText: string,
  baseUrl: string,
  referer = '',
  proxyBase = PROXY_BASE
): string {
  const baseUrlObj = parseSafeHttpsUrl(baseUrl);
  if (!baseUrlObj) return xmlText;

  let rewritten = xmlText.replace(
    /<BaseURL>([^<]+)<\/BaseURL>/gi,
    (full, rawVal) => {
      const candidate = unescapeXmlEntities(rawVal.trim());
      const absUrl = resolveStreamUri(candidate, baseUrlObj);
      if (!absUrl) return full;
      registerMediaHost(absUrl);
      const proxied = buildProxyUrl(absUrl, referer, undefined, proxyBase);
      return `<BaseURL>${escapeXmlAttr(proxied)}</BaseURL>`;
    }
  );

  rewritten = rewritten.replace(
    /(sourceURL|initialization|media)="([^"]+)"/gi,
    (full, attrName, rawVal) => {
      const decoded = unescapeXmlEntities(rawVal.trim());
      if (decoded.includes('$')) {
        if (/^https?:\/\//i.test(decoded)) {
          const safeHostCheck = parseSafeHttpsUrl(
            decoded.replace(/\$[A-Za-z0-9_%-]+\$/g, '0')
          );
          if (safeHostCheck) {
            registerMediaHost(safeHostCheck.href);
            const safeRef = sanitizeReferer(referer);
            const proxied = `${proxyBase}?url=${encodeURIComponent(decoded).replace(
              /%24/g,
              '$'
            )}${safeRef ? `&ref=${encodeURIComponent(safeRef)}` : ''}`;
            return `${attrName}="${escapeXmlAttr(proxied)}"`;
          }
        }
        return full;
      }
      const absUrl = resolveStreamUri(decoded, baseUrlObj);
      if (!absUrl) return full;
      registerMediaHost(absUrl);
      const proxied = buildProxyUrl(absUrl, referer, undefined, proxyBase);
      return `${attrName}="${escapeXmlAttr(proxied)}"`;
    }
  );

  return rewritten;
}

function isHostMatch(rawUrl: string, targetHost: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === targetHost || host.endsWith(`.${targetHost}`);
  } catch {
    return false;
  }
}

function isAnyHostMatch(rawUrl: string, hosts: string[]): boolean {
  return hosts.some((h) => isHostMatch(rawUrl, h));
}

function hostnameLabel(rawUrl: string, fallback = 'Server'): string {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    const parts = host.split('.');
    const main = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    if (!main) return fallback;
    return main.charAt(0).toUpperCase() + main.slice(1);
  } catch {
    return fallback;
  }
}

function inferRefererForSource(source?: string): string {
  const s = (source || '').toLowerCase();
  if (s.includes('animesalt')) return 'https://animesalt.cx/';
  if (s.includes('toonstream')) return 'https://toonstream.us/';
  if (s.includes('desidub')) return 'https://desidubanime.me/';
  if (s.includes('anikoto')) return 'https://anikoto.cz/';
  return 'https://tooniboy.xyz/';
}

const LANG_NAME_MAP: Array<[RegExp, string, string]> = [
  [/\b(?:english|eng)\b/i, 'English', 'en'],
  [/\b(?:hindi|hin)\b/i, 'Hindi', 'hi'],
  [/\b(?:japanese|jpn|jap)\b/i, 'Japanese', 'ja'],
  [/\b(?:tamil|tam)\b/i, 'Tamil', 'ta'],
  [/\b(?:telugu|tel)\b/i, 'Telugu', 'te'],
  [/\b(?:spanish|spa|esp)\b/i, 'Spanish', 'es'],
  [/\b(?:french|fre|fra)\b/i, 'French', 'fr'],
  [/\b(?:german|ger|deu)\b/i, 'German', 'de'],
  [/\b(?:portuguese|por|pt)\b/i, 'Portuguese', 'pt'],
  [/\b(?:italian|ita)\b/i, 'Italian', 'it'],
  [/\b(?:arabic|ara)\b/i, 'Arabic', 'ar'],
  [/\b(?:russian|rus)\b/i, 'Russian', 'ru'],
  [/\b(?:korean|kor)\b/i, 'Korean', 'ko'],
  [/\b(?:indonesian|ind)\b/i, 'Indonesian', 'id'],
];

function inferSubtitleMeta(url: string, explicitLabel?: string, idx = 0): {
  label: string;
  lang: string;
} {
  const probe = `${explicitLabel || ''} ${url.split('?')[0].split('/').pop() || ''}`.replace(
    /[._-]+/g,
    ' '
  );
  if (explicitLabel && explicitLabel.trim()) {
    const found = LANG_NAME_MAP.find(([rx]) => rx.test(explicitLabel));
    return {
      label: explicitLabel.trim().slice(0, 32),
      lang: found ? found[2] : explicitLabel.trim().toLowerCase().slice(0, 8),
    };
  }
  const found = LANG_NAME_MAP.find(([rx]) => rx.test(probe));
  if (found) return {label: found[1], lang: found[2]};
  return {label: `Subtitle ${idx + 1}`, lang: `sub${idx + 1}`};
}

function normalizeCandidateUrl(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/["'<>\\]+$/g, '')
    .replace(/\\\//g, '/');
  if (cleaned.startsWith('//')) return `https:${cleaned}`;
  return cleaned;
}

function isLikelyAdOrPreview(url: string): boolean {
  return /(?:preview|trailer|thumb|thumbnails|sample|sprite|intro-logo|ad[_-]?(?:video|clip))\.(?:mp4|webm|m3u8|vtt)/i.test(
    url
  );
}

interface InternalExtractOutcome {
  stream: ExtractedStream | null;
  reason?: string;
  host: string;
}

/**
 * Safe non-eval decoder for classic Dean Edwards p,a,c,k,e,d JS blocks.
 */
export function unpackPackerSafe(html: string): string {
  const regex =
    /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/g;
  const results: string[] = [];
  let m: RegExpExecArray | null;
  const chars =
    '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

  while ((m = regex.exec(html || '')) !== null) {
    const payload = m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    const radix = parseInt(m[2], 10);
    const count = parseInt(m[3], 10);
    const dict = m[4].split('|');
    if (
      !Number.isFinite(radix) ||
      radix < 2 ||
      radix > 62 ||
      count > 3000
    ) {
      continue;
    }

    const decoded = payload.replace(/\b\w+\b/g, (token) => {
      if (radix <= 36) {
        const idx = parseInt(token, radix);
        if (!Number.isNaN(idx) && idx >= 0 && idx < count && dict[idx]) {
          return dict[idx];
        }
        return token;
      }
      let val = 0;
      for (const ch of token) {
        const ci = chars.indexOf(ch);
        if (ci === -1 || ci >= radix) return token;
        val = val * radix + ci;
      }
      if (val >= 0 && val < count && dict[val]) return dict[val];
      return token;
    });
    results.push(decoded);
  }
  return results.join('\n');
}

function unescapeInlineUrls(text: string): string {
  return (text || '')
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003d/gi, '=')
    .replace(/\\u002f/gi, '/')
    .replace(/&amp;/g, '&');
}

export function findMediaUrlsInText(text: string): {
  m3u8: string[];
  mpd: string[];
  mp4: string[];
  webm: string[];
  subtitles: Array<{url: string; label?: string}>;
} {
  const normalized = unescapeInlineUrls(text);

  const m3u8 = new Set<string>();
  const mpd = new Set<string>();
  const mp4 = new Set<string>();
  const webm = new Set<string>();
  const subtitleMap = new Map<string, string | undefined>();

  const pushCandidate = (
    raw: string,
    forcedType?: 'm3u8' | 'mpd' | 'mp4' | 'webm'
  ) => {
    const candidate = normalizeCandidateUrl(raw);
    if (!/^https:\/\//i.test(candidate)) return;
    if (isLikelyAdOrPreview(candidate)) return;
    const fmt = forcedType || (() => {
      const d = detectStreamFormat(candidate);
      if (d === 'hls') return 'm3u8';
      if (d === 'dash') return 'mpd';
      if (d === 'mp4') return 'mp4';
      if (d === 'webm') return 'webm';
      return null;
    })();
    if (fmt === 'm3u8') m3u8.add(candidate);
    else if (fmt === 'mpd') mpd.add(candidate);
    else if (fmt === 'mp4') mp4.add(candidate);
    else if (fmt === 'webm') webm.add(candidate);
  };

  // 1. Direct URLs (including protocol-relative //cdn... for video/manifests)
  for (const m of normalized.matchAll(
    /(?:https?:)?\/\/[^"'\\\s<>]+\.m3u8?(?:\?[^"'\\\s<>]*)?/gi
  )) {
    pushCandidate(m[0], 'm3u8');
  }
  for (const m of normalized.matchAll(
    /(?:https?:)?\/\/[^"'\\\s<>]+\.mpd(?:\?[^"'\\\s<>]*)?/gi
  )) {
    pushCandidate(m[0], 'mpd');
  }
  for (const m of normalized.matchAll(
    /(?:https?:)?\/\/[^"'\\\s<>]+\.(?:mp4|m4v)(?:\?[^"'\\\s<>]*)?/gi
  )) {
    pushCandidate(m[0], 'mp4');
  }
  for (const m of normalized.matchAll(
    /(?:https?:)?\/\/[^"'\\\s<>]+\.webm(?:\?[^"'\\\s<>]*)?/gi
  )) {
    pushCandidate(m[0], 'webm');
  }

  // 2. HTML5 <source src="..." type="..."> and og:video meta tags
  for (const m of normalized.matchAll(
    /<source[^>]+src=["']([^"']+)["'](?:[^>]+type=["']([^"']+)["'])?/gi
  )) {
    const src = m[1];
    const type = (m[2] || '').toLowerCase();
    if (type.includes('mpegurl')) pushCandidate(src, 'm3u8');
    else if (type.includes('dash+xml')) pushCandidate(src, 'mpd');
    else if (type.includes('video/mp4')) pushCandidate(src, 'mp4');
    else if (type.includes('video/webm')) pushCandidate(src, 'webm');
    else pushCandidate(src);
  }
  for (const m of normalized.matchAll(
    /<meta[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/gi
  )) {
    pushCandidate(m[1]);
  }

  // 3. JS / JSON config fields: file, src, hls, dash, mp4, wurl, videoSource
  for (const m of normalized.matchAll(
    /["']?(?:file|src|hls|hls2|hls3|hls4|dash|mpd|mp4|videoSource|securedLink|streaming_url|wurl)["']?\s*[:=]\s*["']((?:https?:)?\/\/[^"']+)["']/gi
  )) {
    pushCandidate(m[1]);
  }

  // 4. Labeled subtitle objects ({file: "...vtt", label: "English"})
  for (const m of normalized.matchAll(
    /\{[^{}]*?["']?(?:file|src|file_path)["']?\s*:\s*["']((?:https?:)?\/\/[^"']+\.vtt(?:\?[^"']*)?)["'][^{}]*?(?:["']?(?:label|language)["']?\s*:\s*["']([^"']+)["'])?[^{}]*?\}/gi
  )) {
    const subUrl = normalizeCandidateUrl(m[1]);
    if (/^https:\/\//i.test(subUrl) && !/thumbnails?\.vtt/i.test(subUrl)) {
      subtitleMap.set(subUrl, m[2] || subtitleMap.get(subUrl));
    }
  }
  for (const m of normalized.matchAll(
    /(?:https?:)?\/\/[^"'\\\s<>]+\.vtt(?:\?[^"'\\\s<>]*)?/gi
  )) {
    const subUrl = normalizeCandidateUrl(m[0]);
    if (
      /^https:\/\//i.test(subUrl) &&
      !/thumbnails?\.vtt/i.test(subUrl) &&
      !subtitleMap.has(subUrl)
    ) {
      subtitleMap.set(subUrl, undefined);
    }
  }

  const subtitles = Array.from(subtitleMap.entries()).map(([url, label]) => ({
    url,
    label,
  }));

  return {
    m3u8: [...m3u8],
    mpd: [...mpd],
    mp4: [...mp4],
    webm: [...webm],
    subtitles,
  };
}

function findNestedIframeUrl(html: string, baseUrl: string): string | null {
  const rx = /<iframe[^>]+(?:src|data-src)=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = rx.exec(html || '')) !== null) {
    const raw = (match[1] || '').trim();
    if (!raw || raw.startsWith('javascript:') || raw === 'about:blank') continue;
    if (/youtube\.com|youtu\.be|google|doubleclick|ads|captcha|cloudflare/i.test(raw)) {
      continue;
    }
    try {
      const resolved = new URL(raw.startsWith('//') ? `https:${raw}` : raw, baseUrl);
      if (resolved.protocol !== 'https:') continue;
      if (isBlockedHostname(resolved.hostname)) continue;
      if (resolved.href === baseUrl) continue;
      return resolved.href;
    } catch {
      continue;
    }
  }
  return null;
}

async function isStreamReachable(
  rawUrl: string,
  referer = ''
): Promise<boolean> {
  if (!parseSafeHttpsUrl(rawUrl)) return false;
  try {
    const headers: Record<string, string> = {
      'User-Agent': CHROME_UA,
      Range: 'bytes=0-128',
    };
    if (referer) headers.Referer = referer;
    const res = await fetch(rawUrl, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(4500),
      cache: 'no-store',
    });
    return (
      res.ok ||
      res.status === 206 ||
      (res.status >= 300 && res.status < 400 && !!res.headers.get('location'))
    );
  } catch {
    return false;
  }
}

export async function extractVidaraStream(
  embedUrl: string,
  label = 'Vidara Direct',
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  let filecode = '';
  let origin = 'https://vidara.to';
  try {
    const parsed = new URL(embedUrl);
    origin = parsed.origin;
    const match = parsed.pathname.match(/\/(?:e|v|embed)\/([A-Za-z0-9_-]+)/);
    filecode = match ? match[1] : '';
  } catch {
    return null;
  }
  if (!filecode) return null;

  try {
    const apiRef = registerAllowedReferer(origin);
    const res = await fetch(`${origin}/api/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': CHROME_UA,
        Referer: embedUrl,
        Origin: origin,
      },
      body: JSON.stringify({filecode, device: 'desktop'}),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const streamingUrl = String(data?.streaming_url || '').trim();
    if (!streamingUrl || !registerMediaHost(streamingUrl)) return null;

    const referer = apiRef || 'https://vidara.to/';
    const subtitles: ExtractedSubtitle[] = Array.isArray(data?.subtitles)
      ? data.subtitles
          .filter((s: any) => s?.file_path && registerMediaHost(s.file_path))
          .map((s: any, idx: number) => {
            const subMeta = inferSubtitleMeta(
              s.file_path,
              s.language || s.label,
              idx
            );
            return {
              label: subMeta.label,
              lang: subMeta.lang,
              directUrl: s.file_path,
              url: buildProxyUrl(s.file_path, referer),
            };
          })
      : [];

    const fmt = detectStreamFormat(streamingUrl);
    const type: ExtractedStreamType =
      fmt === 'dash' ? 'dash' : fmt === 'mp4' ? 'mp4' : 'hls';

    return {
      name: `${label} (${type === 'hls' ? 'HLS' : type.toUpperCase()})`,
      server: label,
      host: 'vidara',
      type,
      format: type,
      directUrl: streamingUrl,
      proxyUrl: buildProxyUrl(streamingUrl, referer, type),
      originalUrl: embedUrl,
      language: meta?.language,
      source: meta?.source,
      thumbnail: typeof data?.thumbnail === 'string' ? data.thumbnail : '',
      subtitles,
    };
  } catch {
    return null;
  }
}

export async function extractRavokStream(
  embedUrl: string,
  label = 'Ravok Direct',
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  let hash = '';
  try {
    const parsed = new URL(embedUrl);
    const match = parsed.pathname.match(/\/video\/([A-Za-z0-9_-]+)/);
    hash = match ? match[1] : parsed.searchParams.get('data') || '';
  } catch {
    return null;
  }
  if (!hash) return null;

  const preferredRef = inferRefererForSource(meta?.source);
  const candidateReferers = [
    ...new Set([
      preferredRef,
      'https://tooniboy.xyz/',
      'https://animesalt.cx/',
      'https://toonstream.us/',
      'https://desidubanime.me/',
    ]),
  ];

  for (const rParam of candidateReferers) {
    try {
      const body = new URLSearchParams({
        hash,
        r: rParam,
      });
      const res = await fetch(
        `https://ravok.buzz/player/index.php?data=${encodeURIComponent(hash)}&do=getVideo`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': CHROME_UA,
            Referer: embedUrl,
            Origin: 'https://ravok.buzz',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(7000),
          cache: 'no-store',
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const videoSource = String(
        data?.videoSource || data?.securedLink || ''
      ).trim();
      if (!videoSource || !registerMediaHost(videoSource)) continue;

      const fmt = detectStreamFormat(videoSource);
      const type: ExtractedStreamType = data?.hls
        ? 'hls'
        : fmt === 'dash'
          ? 'dash'
          : fmt === 'mp4'
            ? 'mp4'
            : 'hls';

      const referer = 'https://ravok.buzz/';
      return {
        name: `${label} (${type === 'hls' ? 'Multi-Quality HLS' : type.toUpperCase()})`,
        server: label,
        host: 'ravok',
        type,
        format: type,
        directUrl: videoSource,
        proxyUrl: buildProxyUrl(videoSource, referer, type),
        originalUrl: embedUrl,
        language: meta?.language,
        source: meta?.source,
        thumbnail: typeof data?.videoImage === 'string' ? data.videoImage : '',
        subtitles: [],
      };
    } catch {
      continue;
    }
  }

  return null;
}

const RUMBLE_CODE: Record<number, string> = {
  240: 'oaa',
  360: 'baa',
  480: 'caa',
  720: 'gaa',
  1080: 'haa',
};
const RUMBLE_ORDER = [240, 360, 480, 720, 1080];
const RUMBLE_RES: Record<number, string> = {
  240: '426x240',
  360: '640x360',
  480: '854x480',
  720: '1280x720',
  1080: '1920x1080',
};
const RUMBLE_BW: Record<number, number> = {
  240: 450000,
  360: 850000,
  480: 1400000,
  720: 2800000,
  1080: 5000000,
};

export async function extractBlakiteStreamDetailed(
  embedUrl: string,
  label = 'Server MultiQ',
  meta?: {language?: string; source?: string}
): Promise<InternalExtractOutcome> {
  if (!isAnyHostMatch(embedUrl, ['blakiteapi.xyz', 'blakite.com'])) {
    return {stream: null, host: 'blakite', reason: 'Invalid Blakite URL'};
  }

  try {
    const res = await fetch(embedUrl, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: inferRefererForSource(meta?.source),
        Accept: 'text/html,*/*',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) {
      return {stream: null, host: 'blakite', reason: `HTTP ${res.status}`};
    }
    const html = await res.text();
    const match = html.match(/window\.CFG=(\{[\s\S]*?\});/);
    if (!match) {
      return {stream: null, host: 'blakite', reason: 'No CFG config found'};
    }

    let cfg: Record<string, unknown>;
    try {
      cfg = JSON.parse(match[1]);
    } catch {
      return {stream: null, host: 'blakite', reason: 'Invalid CFG JSON'};
    }

    if (typeof cfg?.err === 'string' && cfg.err.trim()) {
      return {
        stream: null,
        host: 'blakite',
        reason: cfg.err.trim().slice(0, 80),
      };
    }

    const dataId = String(cfg?.dataId || '').trim();
    if (!dataId || !/^[A-Za-z0-9_/-]+$/.test(dataId)) {
      return {stream: null, host: 'blakite', reason: 'Content unavailable'};
    }

    const base = 'https://hugh.cdn.rumble.cloud/video/';
    const isHls = String(cfg?.format || '').toUpperCase() === 'M3U8';
    const poster =
      typeof cfg?.poster === 'string' && parseSafeHttpsUrl(cfg.poster)
        ? cfg.poster
        : '';

    if (isHls) {
      const variants: Array<{height: number; url: string}> = [];
      const seen = new Set<number>();
      if (typeof cfg?.ranges === 'string' && cfg.ranges.trim()) {
        for (const line of cfg.ranges.split(/\r?\n/)) {
          const m = line.match(/(\d+-\d+)\s*\(\s*(\d+)\s*p\s*\)/i);
          if (!m) continue;
          const height = parseInt(m[2], 10);
          const code = RUMBLE_CODE[height];
          if (!code || seen.has(height)) continue;
          seen.add(height);
          const variantUrl = `${base}${dataId}.${code}.tar?r_file=chunklist.m3u8&r_type=application%2Fvnd.apple.mpegurl&r_range=${m[1]}`;
          if (registerMediaHost(variantUrl)) {
            variants.push({height, url: variantUrl});
          }
        }
      }

      if (variants.length === 0) {
        const count = Math.min(
          parseInt(String(cfg?.qid || ''), 10) || RUMBLE_ORDER.length,
          RUMBLE_ORDER.length
        );
        for (let i = 0; i < count; i++) {
          const height = RUMBLE_ORDER[i];
          const code = RUMBLE_CODE[height];
          const variantUrl = `${base}${dataId}.${code}.tar?r_file=chunklist.m3u8&r_type=application%2Fvnd.apple.mpegurl`;
          if (registerMediaHost(variantUrl)) {
            variants.push({height, url: variantUrl});
          }
        }
      }

      if (variants.length === 0) {
        return {stream: null, host: 'blakite', reason: 'No HLS variants'};
      }
      variants.sort((a, b) => a.height - b.height);

      const masterLines = ['#EXTM3U', '#EXT-X-VERSION:3'];
      for (const v of variants) {
        masterLines.push(
          `#EXT-X-STREAM-INF:BANDWIDTH=${RUMBLE_BW[v.height] || 1500000},RESOLUTION=${
            RUMBLE_RES[v.height] || `${v.height}p`
          }`
        );
        masterLines.push(
          buildProxyUrl(v.url, 'https://blakiteapi.xyz/', 'hls')
        );
      }
      const m3u8Text = masterLines.join('\n');
      const encoded = encodeInlinePlaylist(m3u8Text);
      const masterUrl =
        encoded.length <= MAX_INLINE_PLAYLIST_BYTES
          ? `${MASTER_BASE}/inline?d=${encodeURIComponent(encoded)}&format=hls`
          : `${MASTER_BASE}/${storeSyntheticPlaylist(m3u8Text)}?format=hls`;
      const highest = variants[variants.length - 1];

      return {
        host: 'blakite',
        stream: {
          name: `${label} (${variants[0].height}p–${highest.height}p HLS)`,
          server: label,
          host: 'blakite',
          type: 'hls',
          format: 'hls',
          directUrl: highest.url,
          proxyUrl: masterUrl,
          originalUrl: embedUrl,
          language: meta?.language,
          source: meta?.source,
          thumbnail: poster,
          subtitles: [],
        },
      };
    }

    const count = Math.min(
      parseInt(String(cfg?.qid || ''), 10) || 3,
      RUMBLE_ORDER.length
    );
    const qualities: ExtractedQuality[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const height = RUMBLE_ORDER[i];
      const code = RUMBLE_CODE[height];
      const mp4Url = `${base}${dataId}.${code}.mp4`;
      if (registerMediaHost(mp4Url)) {
        qualities.push({
          label: `${height}p`,
          height,
          directUrl: mp4Url,
          url: buildProxyUrl(mp4Url, 'https://blakiteapi.xyz/', 'mp4'),
        });
      }
    }
    if (qualities.length === 0) {
      return {stream: null, host: 'blakite', reason: 'No MP4 qualities'};
    }

    const top = qualities[0];
    return {
      host: 'blakite',
      stream: {
        name: `${label} (${top.label} MP4)`,
        server: label,
        host: 'blakite',
        type: 'mp4',
        format: 'mp4',
        directUrl: top.directUrl,
        proxyUrl: top.url,
        originalUrl: embedUrl,
        language: meta?.language,
        source: meta?.source,
        qualities,
        thumbnail: poster,
        subtitles: [],
      },
    };
  } catch {
    return {stream: null, host: 'blakite', reason: 'Timeout or network error'};
  }
}

export async function extractBlakiteStream(
  embedUrl: string,
  label = 'Server MultiQ',
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  const outcome = await extractBlakiteStreamDetailed(embedUrl, label, meta);
  return outcome.stream;
}

function inferQualityLabelFromText(text: string): {
  label: string;
  height: number;
} {
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // keep raw
  }
  const m = decoded.match(/\b(2160|1440|1080|720|480|360)p\b/i);
  if (m) {
    const h = parseInt(m[1], 10);
    return {label: `${h}p`, height: h};
  }
  if (/\b4k\b/i.test(decoded)) return {label: '2160p', height: 2160};
  return {label: 'HD', height: 720};
}

export async function extractFilesForeverStreamDetailed(
  embedUrl: string,
  label = 'FilesForever',
  meta?: {language?: string; source?: string}
): Promise<InternalExtractOutcome> {
  const safeEmbed = parseSafeHttpsUrl(embedUrl);
  if (!safeEmbed) {
    return {stream: null, host: 'filesforever', reason: 'Invalid URL'};
  }

  const idMatch = safeEmbed.pathname.match(
    /\/(?:embed|file|files|svid|v)\/([A-Za-z0-9_-]+)/i
  );
  if (!idMatch) {
    return {stream: null, host: 'filesforever', reason: 'No file ID found'};
  }

  const filePageUrl = `https://filesforever.link/file/${idMatch[1]}`;
  try {
    const res = await fetch(filePageUrl, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: inferRefererForSource(meta?.source),
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        stream: null,
        host: 'filesforever',
        reason: `HTTP ${res.status}`,
      };
    }

    const finalParsed = parseSafeHttpsUrl(res.url);
    const safeRef =
      (finalParsed ? registerAllowedReferer(finalParsed.origin) : '') ||
      'https://filesforever.link/';
    const html = await res.text();
    const unescaped = unescapeInlineUrls(html);

    const candidates = new Set<string>();
    // Match href/src attributes and raw worker links pointing to video files (including ?name=...mkv)
    for (const m of unescaped.matchAll(
      /href=["'](https:\/\/[^"'<>\s]+)["']/gi
    )) {
      const candidate = normalizeCandidateUrl(m[1]);
      if (!parseSafeHttpsUrl(candidate)) continue;
      const fmt = detectStreamFormat(candidate);
      if (fmt !== 'embed') {
        candidates.add(candidate);
      }
    }
    for (const m of unescaped.matchAll(
      /https:\/\/[^\s"'<>]+\.(?:mkv|mp4|webm|m3u8|mpd)(?:\?[^\s"'<>]*)?/gi
    )) {
      const candidate = normalizeCandidateUrl(m[0]);
      if (!parseSafeHttpsUrl(candidate)) continue;
      const fmt = detectStreamFormat(candidate);
      if (fmt !== 'embed') {
        candidates.add(candidate);
      }
    }

    if (candidates.size === 0) {
      return {
        stream: null,
        host: 'filesforever',
        reason: 'No direct file URL on /file page',
      };
    }

    // Prefer highest quality first, verify upstream reachability (drops dead 404 CAMRips)
    const ranked = Array.from(candidates)
      .map((url) => ({
        url,
        fmt: detectStreamFormat(url),
        q: inferQualityLabelFromText(url),
      }))
      .filter((c) => c.fmt !== 'embed')
      .sort((a, b) => b.q.height - a.q.height);

    let sawUnreachable = false;
    for (const cand of ranked.slice(0, 4)) {
      const ok = await isStreamReachable(cand.url, safeRef);
      if (!ok) {
        sawUnreachable = true;
        continue;
      }
      if (!registerMediaHost(cand.url)) continue;

      const type: ExtractedStreamType =
        cand.fmt === 'hls' ||
        cand.fmt === 'dash' ||
        cand.fmt === 'mp4' ||
        cand.fmt === 'webm' ||
        cand.fmt === 'mkv'
          ? cand.fmt
          : 'mp4';

      const proxied = buildProxyUrl(cand.url, safeRef, type);
      const displayLabel = label.replace(/\s*\(\d+p\)\s*/i, ' ').trim();
      return {
        host: 'filesforever',
        stream: {
          name: `${displayLabel || 'FilesForever'} (${cand.q.label} ${type.toUpperCase()})`,
          server: label,
          host: 'filesforever',
          type,
          format: type,
          directUrl: cand.url,
          proxyUrl: proxied,
          originalUrl: embedUrl,
          language: meta?.language,
          source: meta?.source,
          ...(type === 'mp4' || type === 'mkv' || type === 'webm'
            ? {
                qualities: [
                  {
                    label: cand.q.label,
                    height: cand.q.height,
                    directUrl: cand.url,
                    url: proxied,
                  },
                ],
              }
            : {}),
          thumbnail: '',
          subtitles: [],
        },
      };
    }

    return {
      stream: null,
      host: 'filesforever',
      reason: sawUnreachable
        ? 'File unavailable upstream (404)'
        : 'No playable file mirror',
    };
  } catch {
    return {
      stream: null,
      host: 'filesforever',
      reason: 'Timeout or network error',
    };
  }
}

async function extractDoodStream(
  embedUrl: string,
  label: string,
  meta?: {language?: string; source?: string}
): Promise<InternalExtractOutcome> {
  const safeEmbed = parseSafeHttpsUrl(embedUrl);
  if (!safeEmbed) return {stream: null, host: 'dood', reason: 'Invalid URL'};

  try {
    const res = await fetch(safeEmbed.href, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: inferRefererForSource(meta?.source),
        Accept: 'text/html,*/*',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) {
      return {stream: null, host: 'dood', reason: `HTTP ${res.status}`};
    }

    const finalParsed = parseSafeHttpsUrl(res.url) || safeEmbed;
    const finalOrigin = registerAllowedReferer(finalParsed.origin);
    const html = await res.text();
    const passMatch = html.match(/\/pass_md5\/[^'"\s]+/);
    const tokenMatch = html.match(/makePlay[\s\S]*?token=([A-Za-z0-9]+)/);

    if (passMatch && tokenMatch) {
      const passUrl = `${finalParsed.origin}${passMatch[0]}`;
      const passRes = await fetch(passUrl, {
        headers: {
          'User-Agent': CHROME_UA,
          Referer: finalParsed.href,
        },
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      });
      if (passRes.ok) {
        const prefix = (await passRes.text()).trim();
        const chars =
          'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let rand = '';
        for (let i = 0; i < 10; i++) {
          rand += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        const mp4Url = `${prefix}${rand}?token=${tokenMatch[1]}&expiry=${Date.now()}`;
        if (registerMediaHost(mp4Url)) {
          const proxied = buildProxyUrl(mp4Url, finalOrigin, 'mp4');
          return {
            host: 'dood',
            stream: {
              name: `${label} (MP4)`,
              server: label,
              host: 'dood',
              type: 'mp4',
              format: 'mp4',
              directUrl: mp4Url,
              proxyUrl: proxied,
              originalUrl: embedUrl,
              language: meta?.language,
              source: meta?.source,
              qualities: [
                {label: 'HD', height: 720, directUrl: mp4Url, url: proxied},
              ],
              thumbnail: '',
              subtitles: [],
            },
          };
        }
      }
    }

    return extractGenericEmbedStreamDetailed(embedUrl, 'dood', label, meta);
  } catch {
    return {stream: null, host: 'dood', reason: 'Request failed'};
  }
}

async function extractMegaPlayPlaintext(
  embedUrl: string,
  label: string,
  meta?: {language?: string; source?: string}
): Promise<InternalExtractOutcome> {
  const safeEmbed = parseSafeHttpsUrl(embedUrl);
  const host = isHostMatch(embedUrl, 'vidtube.site') ? 'vidtube' : 'megaplay';
  if (!safeEmbed) return {stream: null, host, reason: 'Invalid URL'};

  try {
    const pageRes = await fetch(safeEmbed.href, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: 'https://anikoto.cz/',
        Accept: 'text/html,*/*',
      },
      signal: AbortSignal.timeout(7000),
      cache: 'no-store',
    });
    if (!pageRes.ok) {
      return {stream: null, host, reason: `HTTP ${pageRes.status}`};
    }

    const html = await pageRes.text();
    const idMatch = html.match(/data-id=["'](\d+)["']/i);
    if (!idMatch) {
      return {stream: null, host, reason: 'No source ID'};
    }

    const sParam = safeEmbed.searchParams.get('s');
    const getSourcesUrl = `${safeEmbed.origin}/stream/getSources?id=${encodeURIComponent(
      idMatch[1]
    )}${sParam ? `&s=${encodeURIComponent(sParam)}` : ''}`;

    const apiRes = await fetch(getSourcesUrl, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: safeEmbed.href,
        'X-Requested-With': 'XMLHttpRequest',
      },
      signal: AbortSignal.timeout(7000),
      cache: 'no-store',
    });
    if (!apiRes.ok) {
      return {stream: null, host, reason: `API HTTP ${apiRes.status}`};
    }

    const data = await apiRes.json();
    const plainSource = Array.isArray(data?.sources)
      ? String(data.sources[0]?.file || data.sources[0]?.url || '').trim()
      : typeof data?.sources === 'object' && data?.sources?.file
        ? String(data.sources.file).trim()
        : typeof data?.sources === 'string'
          ? data.sources.trim()
          : '';

    if (!plainSource || !/^https:\/\//i.test(plainSource)) {
      return {
        stream: null,
        host,
        reason: data?.enc
          ? 'Encrypted payload — iframe fallback'
          : 'No direct source returned',
      };
    }

    if (!registerMediaHost(plainSource)) {
      return {stream: null, host, reason: 'Blocked media host'};
    }

    const safeRef = registerAllowedReferer(safeEmbed.origin);
    const fmt = detectStreamFormat(plainSource);
    const type: ExtractedStreamType =
      fmt === 'dash' ? 'dash' : fmt === 'mp4' ? 'mp4' : 'hls';

    const subtitles: ExtractedSubtitle[] = Array.isArray(data?.tracks)
      ? data.tracks
          .filter(
            (t: any) =>
              t?.file &&
              t?.kind !== 'thumbnails' &&
              !/thumbnails?\.vtt/i.test(String(t.file)) &&
              registerMediaHost(t.file)
          )
          .slice(0, 10)
          .map((t: any, idx: number) => {
            const subMeta = inferSubtitleMeta(t.file, t.label, idx);
            return {
              label: subMeta.label,
              lang: subMeta.lang,
              directUrl: t.file,
              url: buildProxyUrl(t.file, safeRef),
            };
          })
      : [];

    return {
      host,
      stream: {
        name: `${label} (${type === 'hls' ? 'HLS' : type.toUpperCase()})`,
        server: label,
        host,
        type,
        format: type,
        directUrl: plainSource,
        proxyUrl: buildProxyUrl(plainSource, safeRef, type),
        originalUrl: embedUrl,
        language: meta?.language,
        source: meta?.source,
        thumbnail: typeof data?.image === 'string' ? data.image : '',
        subtitles,
      },
    };
  } catch {
    return {stream: null, host, reason: 'Request failed'};
  }
}

async function extractGenericEmbedStreamDetailed(
  embedUrl: string,
  hostName: string,
  label: string,
  meta?: {language?: string; source?: string},
  hop = 0
): Promise<InternalExtractOutcome> {
  const safeEmbed = parseSafeHttpsUrl(embedUrl);
  if (!safeEmbed) {
    return {stream: null, host: hostName, reason: 'Invalid URL'};
  }

  try {
    const initialOriginRef = registerAllowedReferer(safeEmbed.origin);
    const res = await fetch(safeEmbed.href, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: inferRefererForSource(meta?.source),
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        stream: null,
        host: hostName,
        reason: `HTTP ${res.status}`,
      };
    }

    let finalOriginRef = initialOriginRef;
    let finalHref = safeEmbed.href;
    try {
      const finalParsed = parseSafeHttpsUrl(res.url);
      if (finalParsed) {
        finalOriginRef = registerAllowedReferer(finalParsed.origin);
        finalHref = finalParsed.href;
      }
    } catch {
      // keep initial
    }

    const html = await res.text();
    if (/video unavailable|file was deleted|not found/i.test(html.slice(0, 1500))) {
      return {stream: null, host: hostName, reason: 'Video unavailable'};
    }
    if (/challenges\.cloudflare\.com|<title>just a moment/i.test(html)) {
      return {stream: null, host: hostName, reason: 'Challenge protected'};
    }

    const unpackedPass1 = unpackPackerSafe(html);
    const unpackedPass2 = unpackedPass1 ? unpackPackerSafe(unpackedPass1) : '';
    const combined = `${html}\n${unpackedPass1}\n${unpackedPass2}`;
    const {m3u8, mpd, mp4, webm, subtitles: subEntries} =
      findMediaUrlsInText(combined);

    const safeRef =
      sanitizeReferer(finalOriginRef) ||
      sanitizeReferer(initialOriginRef) ||
      'https://tooniboy.xyz/';

    const subtitles: ExtractedSubtitle[] = subEntries
      .slice(0, 8)
      .filter((s) => registerMediaHost(s.url))
      .map((s, idx) => {
        const subMeta = inferSubtitleMeta(s.url, s.label, idx);
        return {
          label: subMeta.label,
          lang: subMeta.lang,
          directUrl: s.url,
          url: buildProxyUrl(s.url, safeRef),
        };
      });

    const candidateGroups: Array<{
      list: string[];
      type: 'hls' | 'dash' | 'mp4' | 'webm';
      badge: string;
    }> = [
      {list: m3u8, type: 'hls', badge: 'HLS'},
      {list: mpd, type: 'dash', badge: 'DASH'},
      {list: mp4, type: 'mp4', badge: 'MP4'},
      {list: webm, type: 'webm', badge: 'WEBM'},
    ];

    for (const group of candidateGroups) {
      for (const candidate of group.list.slice(0, 5)) {
        if (!parseSafeHttpsUrl(candidate)) continue;
        if (!(await isStreamReachable(candidate, safeRef))) continue;
        if (!registerMediaHost(candidate)) continue;
        const proxied = buildProxyUrl(candidate, safeRef, group.type);
        return {
          host: hostName,
          stream: {
            name: `${label} (${group.badge})`,
            server: label,
            host: hostName,
            type: group.type,
            format: group.type,
            directUrl: candidate,
            proxyUrl: proxied,
            originalUrl: embedUrl,
            language: meta?.language,
            source: meta?.source,
            ...(group.type === 'mp4' || group.type === 'webm'
              ? {
                  qualities: [
                    {
                      label: 'HD',
                      height: 720,
                      directUrl: candidate,
                      url: proxied,
                    },
                  ],
                }
              : {}),
            thumbnail: '',
            subtitles,
          },
        };
      }
    }

    // Follow 1-hop nested iframe if present and no direct media URL found yet
    if (hop === 0) {
      const nestedIframe = findNestedIframeUrl(html, finalHref);
      if (nestedIframe) {
        return extractGenericEmbedStreamDetailed(
          nestedIframe,
          hostName,
          label,
          meta,
          1
        );
      }
    }

    return {
      stream: null,
      host: hostName,
      reason:
        m3u8.length + mpd.length + mp4.length + webm.length > 0
          ? 'Media link unreachable'
          : 'No direct media URL found',
    };
  } catch {
    return {stream: null, host: hostName, reason: 'Timeout or network error'};
  }
}

export async function extractGenericEmbedStream(
  embedUrl: string,
  hostName: string,
  label: string,
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  const outcome = await extractGenericEmbedStreamDetailed(
    embedUrl,
    hostName,
    label,
    meta
  );
  return outcome.stream;
}

const STREAMWISH_FAMILY = [
  'streamwish.com',
  'streamwish.to',
  'swishsrv.com',
  'strwish.com',
  'dwish.pro',
  'cybervynx.com',
  'earnvids.com',
  'vidhide.com',
  'vidhidepro.com',
  'vidhidevip.com',
];

const FILEMOON_FAMILY = [
  'filemoon.sx',
  'filemoon.to',
  'filemoon.in',
  'filemoon.wf',
];

const VIDMOLY_FAMILY = [
  'vidmoly.net',
  'vidmoly.biz',
  'vidmoly.me',
  'vidmoly.to',
];

const RUBY_FAMILY = [
  'rubystm.com',
  'rubyvod.com',
  'streamruby.com',
  'rubystream.xyz',
];

const VOE_FAMILY = ['voe.sx', 'voe-unblock.com', 'voeunblock.com'];

const LULU_FAMILY = ['lulustream.com', 'luluvdo.com', 'luluvid.com'];

const DOOD_FAMILY = [
  'doodstream.com',
  'dood.to',
  'dood.la',
  'dood.li',
  'dood.ws',
  'dood.watch',
  'ds2play.com',
  'd0000d.com',
];

const MIXDROP_FAMILY = [
  'mixdrop.ag',
  'mixdrop.co',
  'mixdrop.to',
  'mixdrop.sx',
  'mixdrop.ch',
  'mixdrop.bz',
];

const STREAMTAPE_FAMILY = [
  'streamtape.com',
  'streamtape.to',
  'streamtape.net',
  'shavetape.cash',
];

export async function extractDirectStreamsDetailed(
  servers: ExtractorInputServer[]
): Promise<ExtractorBatchResult> {
  const emptyStats: ExtractorBatchStats = {
    total: 0,
    extracted: 0,
    direct: 0,
    fallback: 0,
    byFormat: {hls: 0, dash: 0, mp4: 0, webm: 0, mkv: 0},
  };
  if (!Array.isArray(servers) || servers.length === 0) {
    return {sources: [], results: [], stats: emptyStats};
  }

  const tasks: Array<{
    input: {label: string; rawUrl: string; source?: string};
    promise: Promise<InternalExtractOutcome>;
  }> = [];
  const seenUrls = new Set<string>();
  let genericCount = 0;

  for (const srv of servers.slice(0, 40)) {
    const rawUrl = sanitizeUrl(srv?.link || srv?.url || '');
    if (!rawUrl || seenUrls.has(rawUrl)) continue;
    seenUrls.add(rawUrl);

    const label = (srv?.server || srv?.name || hostnameLabel(rawUrl, 'Direct'))
      .trim()
      .slice(0, 60);
    const meta = {language: srv?.language, source: srv?.source};
    const parsed = parseSafeHttpsUrl(rawUrl);
    if (!parsed) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: Promise.resolve({
          stream: null,
          host: hostnameLabel(rawUrl, 'unknown').toLowerCase(),
          reason: 'Unsupported URL scheme',
        }),
      });
      continue;
    }

    const directFmt = detectStreamFormat(rawUrl);
    if (directFmt !== 'embed') {
      if (registerMediaHost(rawUrl)) {
        const type: ExtractedStreamType =
          directFmt === 'hls' ||
          directFmt === 'dash' ||
          directFmt === 'mp4' ||
          directFmt === 'webm' ||
          directFmt === 'mkv'
            ? directFmt
            : 'mp4';
        tasks.push({
          input: {label, rawUrl, source: srv?.source},
          promise: Promise.resolve({
            host: 'direct',
            stream: {
              name: `${label} (${type === 'hls' ? 'HLS' : type.toUpperCase()})`,
              server: label,
              host: 'direct',
              type,
              format: type,
              directUrl: rawUrl,
              proxyUrl: rawUrl,
              originalUrl: rawUrl,
              language: meta.language,
              source: meta.source,
              thumbnail: '',
              subtitles: [],
            },
          }),
        });
      }
      continue;
    }

    if (isAnyHostMatch(rawUrl, ['blakiteapi.xyz', 'blakite.com'])) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractBlakiteStreamDetailed(rawUrl, label, meta),
      });
    } else if (isAnyHostMatch(rawUrl, ['filesforever.link', 'pro.theneozen.com'])) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractFilesForeverStreamDetailed(rawUrl, label, meta),
      });
    } else if (isHostMatch(rawUrl, 'ravok.buzz')) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractRavokStream(rawUrl, label, meta).then((stream) => ({
          stream,
          host: 'ravok',
          reason: stream ? undefined : 'Ravok API returned no stream',
        })),
      });
    } else if (isAnyHostMatch(rawUrl, ['vidara.to', 'vidara.so'])) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractVidaraStream(rawUrl, label, meta).then((stream) => ({
          stream,
          host: 'vidara',
          reason: stream ? undefined : 'Vidara API returned no stream',
        })),
      });
    } else if (isAnyHostMatch(rawUrl, VIDMOLY_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'vidmoly',
          label,
          meta
        ),
      });
    } else if (isAnyHostMatch(rawUrl, RUBY_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(rawUrl, 'ruby', label, meta),
      });
    } else if (isAnyHostMatch(rawUrl, VOE_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(rawUrl, 'voe', label, meta),
      });
    } else if (isAnyHostMatch(rawUrl, STREAMWISH_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'streamwish',
          label,
          meta
        ),
      });
    } else if (isAnyHostMatch(rawUrl, FILEMOON_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'filemoon',
          label,
          meta
        ),
      });
    } else if (isAnyHostMatch(rawUrl, LULU_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'lulustream',
          label,
          meta
        ),
      });
    } else if (isAnyHostMatch(rawUrl, DOOD_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractDoodStream(rawUrl, label, meta),
      });
    } else if (isAnyHostMatch(rawUrl, MIXDROP_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'mixdrop',
          label,
          meta
        ),
      });
    } else if (isAnyHostMatch(rawUrl, STREAMTAPE_FAMILY)) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'streamtape',
          label,
          meta
        ),
      });
    } else if (isHostMatch(rawUrl, 'mp4upload.com')) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          'mp4upload',
          label,
          meta
        ),
      });
    } else if (isAnyHostMatch(rawUrl, ['megaplay.buzz', 'vidtube.site'])) {
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractMegaPlayPlaintext(rawUrl, label, meta),
      });
    } else if (genericCount < 25) {
      genericCount += 1;
      tasks.push({
        input: {label, rawUrl, source: srv?.source},
        promise: extractGenericEmbedStreamDetailed(
          rawUrl,
          hostnameLabel(rawUrl, 'embed').toLowerCase(),
          label,
          meta
        ),
      });
    }
  }

  if (tasks.length === 0) {
    return {sources: [], results: [], stats: emptyStats};
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.promise));
  const sources: ExtractedStream[] = [];
  const results: ExtractorServerReport[] = [];
  const seenDirect = new Set<string>();
  const stats: ExtractorBatchStats = {
    total: tasks.length,
    extracted: 0,
    direct: 0,
    fallback: 0,
    byFormat: {hls: 0, dash: 0, mp4: 0, webm: 0, mkv: 0},
  };

  for (let i = 0; i < settled.length; i++) {
    const taskMeta = tasks[i].input;
    const item = settled[i];
    if (item.status === 'fulfilled' && item.value.stream) {
      const s = item.value.stream;
      const isDirectInput = s.host === 'direct';
      if (isDirectInput) stats.direct += 1;
      else stats.extracted += 1;
      if (s.type in stats.byFormat) {
        stats.byFormat[s.type] += 1;
      }
      results.push({
        server: taskMeta.label,
        originalUrl: taskMeta.rawUrl,
        host: s.host,
        status: isDirectInput ? 'direct' : 'extracted',
        format: s.format,
        name: s.name,
        source: taskMeta.source,
      });
      if (!seenDirect.has(s.directUrl)) {
        seenDirect.add(s.directUrl);
        sources.push(s);
      }
    } else {
      stats.fallback += 1;
      const host =
        item.status === 'fulfilled'
          ? item.value.host
          : hostnameLabel(taskMeta.rawUrl, 'embed').toLowerCase();
      const reason =
        item.status === 'fulfilled' ? item.value.reason : 'Extractor error';
      results.push({
        server: taskMeta.label,
        originalUrl: taskMeta.rawUrl,
        host,
        status: 'embed_fallback',
        format: 'embed',
        source: taskMeta.source,
        reason,
      });
    }
  }

  const rank = (s: ExtractedStream) => {
    if (s.host === 'ravok') return 0;
    if (s.host === 'blakite' && s.type === 'hls') return 1;
    if (s.host === 'vidara') return 2;
    if (s.host === 'vidmoly' && s.type === 'hls') return 3;
    if (s.type === 'hls') return 4;
    if (s.type === 'dash') return 5;
    if (s.host === 'blakite' && s.type === 'mp4') return 6;
    if (s.type === 'mp4') return 7;
    return 8;
  };

  sources.sort((a, b) => rank(a) - rank(b));
  return {sources, results, stats};
}

export async function extractDirectStreams(
  servers: ExtractorInputServer[]
): Promise<ExtractedStream[]> {
  const {sources} = await extractDirectStreamsDetailed(servers);
  return sources;
}
