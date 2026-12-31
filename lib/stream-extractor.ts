import crypto from 'node:crypto';
import {detectStreamFormat, sanitizeUrl, type StreamFormat} from './mirrorbox-utils';

export const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const PROXY_BASE = '/api/hls-proxy';
export const MASTER_BASE = '/api/hls-master';

const MAX_ALLOWED_HOSTS = 300;
const PINNED_HOSTS = [
  'vidara.to',
  'ravok.buzz',
  'blakiteapi.xyz',
  'hugh.cdn.rumble.cloud',
];

const DEFAULT_REFERERS = [
  'https://vidara.to/',
  'https://ravok.buzz/',
  'https://blakiteapi.xyz/',
  'https://vidmoly.biz/',
  'https://vidmoly.net/',
  'https://rubystm.com/',
  'https://rubyvod.com/',
  'https://voe.sx/',
  'https://tooniboy.xyz/',
  'https://streamwish.com/',
  'https://filemoon.sx/',
  'https://lulustream.com/',
  'https://doodstream.com/',
  'https://mixdrop.ag/',
  'https://streamtape.com/',
];

const MAX_SYNTHETIC_PLAYLISTS = 300;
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

export interface ExtractedStream {
  name: string;
  server: string;
  host: string;
  type: 'hls' | 'dash' | 'mp4' | 'webm' | 'mkv';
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

const IP_LITERAL_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export function isBlockedHostname(hostname: string): boolean {
  const host = (hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.includes(':') || // block all IPv6 literals
    IP_LITERAL_REGEX.test(host) // block all bare IPv4 literals (private/loopback/metadata/etc.)
  ) {
    return true;
  }
  return false;
}

export function parseSafeHttpUrl(rawUrl?: string | null): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443' && parsed.port !== '80') return null;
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

export function isAllowedMediaUrl(rawUrl: string): boolean {
  const parsed = parseSafeHttpsUrl(rawUrl);
  if (!parsed) return false;
  const {allowedMediaHosts} = getRegistry();
  return allowedMediaHosts.has(parsed.hostname.toLowerCase());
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

  // Propagate query tokens (e.g. Vidara ?token=...) to relative variant/segment playlists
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

/**
 * Rewrites DASH (.mpd) BaseURL tags and static media/initialization attributes
 * so segments flow through the SSRF-safe proxy with the proper Referer header.
 */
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
      // Preserve DASH template tokens like $Number$, $RepresentationID$, $Time$
      if (decoded.includes('$')) {
        if (/^https?:\/\//i.test(decoded)) {
          const safeHostCheck = parseSafeHttpsUrl(
            decoded.replace(/\$[A-Za-z0-9_%-]+\$/g, '0')
          );
          if (safeHostCheck) {
            registerMediaHost(safeHostCheck.href);
            const proxied = `${proxyBase}?url=${encodeURIComponent(decoded).replace(/%24/g, '$')}${
              sanitizeReferer(referer)
                ? `&ref=${encodeURIComponent(sanitizeReferer(referer))}`
                : ''
            }`;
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

function hostnameLabel(rawUrl: string, fallback = 'Server'): string {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    const main = host.split('.')[0];
    if (!main) return fallback;
    return main.charAt(0).toUpperCase() + main.slice(1);
  } catch {
    return fallback;
  }
}

export async function extractVidaraStream(
  embedUrl: string,
  label = 'Vidara Direct',
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  let filecode = '';
  try {
    const parsed = new URL(embedUrl);
    const match = parsed.pathname.match(/\/(?:e|v|embed)\/([A-Za-z0-9_-]+)/);
    filecode = match ? match[1] : '';
  } catch {
    return null;
  }
  if (!filecode) return null;

  try {
    const res = await fetch('https://vidara.to/api/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': CHROME_UA,
        Referer: embedUrl,
        Origin: 'https://vidara.to',
      },
      body: JSON.stringify({filecode, device: 'desktop'}),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const streamingUrl = String(data?.streaming_url || '').trim();
    if (!streamingUrl || !registerMediaHost(streamingUrl)) return null;

    const referer = 'https://vidara.to/';
    const subtitles: ExtractedSubtitle[] = Array.isArray(data?.subtitles)
      ? data.subtitles
          .filter((s: any) => s?.file_path && registerMediaHost(s.file_path))
          .map((s: any, idx: number) => ({
            label: s.language || s.label || `Subtitle ${idx + 1}`,
            lang: String(s.language || `sub${idx + 1}`)
              .toLowerCase()
              .slice(0, 8),
            directUrl: s.file_path,
            url: buildProxyUrl(s.file_path, referer),
          }))
      : [];

    const fmt = detectStreamFormat(streamingUrl);
    const type: ExtractedStream['type'] =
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

  try {
    const body = new URLSearchParams({
      hash,
      r: 'https://tooniboy.xyz/',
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
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const videoSource = String(data?.videoSource || '').trim();
    if (!data?.hls || !videoSource || !registerMediaHost(videoSource)) {
      return null;
    }

    const referer = 'https://ravok.buzz/';
    return {
      name: `${label} (Multi-Quality HLS)`,
      server: label,
      host: 'ravok',
      type: 'hls',
      format: 'hls',
      directUrl: videoSource,
      proxyUrl: buildProxyUrl(videoSource, referer, 'hls'),
      originalUrl: embedUrl,
      language: meta?.language,
      source: meta?.source,
      thumbnail: typeof data?.videoImage === 'string' ? data.videoImage : '',
      subtitles: [],
    };
  } catch {
    return null;
  }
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

export async function extractBlakiteStream(
  embedUrl: string,
  label = 'Server MultiQ',
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  if (!isHostMatch(embedUrl, 'blakiteapi.xyz')) return null;

  try {
    const res = await fetch(embedUrl, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: 'https://tooniboy.xyz/',
        Accept: 'text/html,*/*',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/window\.CFG=(\{[\s\S]*?\});/);
    if (!match) return null;

    let cfg: any;
    try {
      cfg = JSON.parse(match[1]);
    } catch {
      return null;
    }

    const dataId = String(cfg?.dataId || '').trim();
    if (!dataId || !/^[A-Za-z0-9_/-]+$/.test(dataId)) return null;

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
          parseInt(cfg?.qid, 10) || RUMBLE_ORDER.length,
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

      if (variants.length === 0) return null;
      variants.sort((a, b) => a.height - b.height);

      const masterLines = ['#EXTM3U', '#EXT-X-VERSION:3'];
      for (const v of variants) {
        masterLines.push(
          `#EXT-X-STREAM-INF:BANDWIDTH=${RUMBLE_BW[v.height] || 1500000},RESOLUTION=${
            RUMBLE_RES[v.height] || `${v.height}p`
          }`
        );
        masterLines.push(buildProxyUrl(v.url, 'https://blakiteapi.xyz/', 'hls'));
      }
      const playlistId = storeSyntheticPlaylist(masterLines.join('\n'));
      const highest = variants[variants.length - 1];

      return {
        name: `${label} (${variants[0].height}p–${highest.height}p HLS)`,
        server: label,
        host: 'blakite',
        type: 'hls',
        format: 'hls',
        directUrl: highest.url,
        proxyUrl: `${MASTER_BASE}/${playlistId}?format=hls`,
        originalUrl: embedUrl,
        language: meta?.language,
        source: meta?.source,
        thumbnail: poster,
        subtitles: [],
      };
    }

    // MP4 mode
    const count = Math.min(parseInt(cfg?.qid, 10) || 3, RUMBLE_ORDER.length);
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
    if (qualities.length === 0) return null;

    const top = qualities[0];
    return {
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
    };
  } catch {
    return null;
  }
}

/**
 * Safe non-eval decoder for classic Dean Edwards p,a,c,k,e,d JS blocks.
 */
export function unpackPackerSafe(html: string): string {
  const regex =
    /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/g;
  const results: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html || '')) !== null) {
    const payload = m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    const radix = parseInt(m[2], 10);
    const count = parseInt(m[3], 10);
    const dict = m[4].split('|');
    if (
      !Number.isFinite(radix) ||
      radix < 2 ||
      radix > 62 ||
      count > 2500
    ) {
      continue;
    }

    const chars =
      '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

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
    .replace(/&amp;/g, '&');
}

export function findMediaUrlsInText(text: string): {
  m3u8: string[];
  mpd: string[];
  mp4: string[];
  webm: string[];
  subtitles: string[];
} {
  const normalized = unescapeInlineUrls(text);
  const m3u8 = [
    ...new Set(
      normalized.match(/https:\/\/[^"'\\\s<>]+\.m3u8?(?:\?[^"'\\\s<>]*)?/gi) ||
        []
    ),
  ];
  const mpd = [
    ...new Set(
      normalized.match(/https:\/\/[^"'\\\s<>]+\.mpd(?:\?[^"'\\\s<>]*)?/gi) || []
    ),
  ];
  const mp4 = [
    ...new Set(
      normalized.match(
        /https:\/\/[^"'\\\s<>]+\.(?:mp4|m4v)(?:\?[^"'\\\s<>]*)?/gi
      ) || []
    ),
  ];
  const webm = [
    ...new Set(
      normalized.match(/https:\/\/[^"'\\\s<>]+\.webm(?:\?[^"'\\\s<>]*)?/gi) ||
        []
    ),
  ];
  const subtitles = [
    ...new Set(
      normalized.match(/https:\/\/[^"'\\\s<>]+\.vtt(?:\?[^"'\\\s<>]*)?/gi) || []
    ),
  ];
  return {m3u8, mpd, mp4, webm, subtitles};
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
      signal: AbortSignal.timeout(4000),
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

export async function extractGenericEmbedStream(
  embedUrl: string,
  hostName: string,
  label: string,
  meta?: {language?: string; source?: string}
): Promise<ExtractedStream | null> {
  const safeEmbed = parseSafeHttpsUrl(embedUrl);
  if (!safeEmbed) return null;

  try {
    const initialOriginRef = registerAllowedReferer(safeEmbed.origin);
    const res = await fetch(safeEmbed.href, {
      headers: {
        'User-Agent': CHROME_UA,
        Referer: 'https://tooniboy.xyz/',
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;

    let finalOriginRef = initialOriginRef;
    try {
      const finalParsed = parseSafeHttpsUrl(res.url);
      if (finalParsed) {
        finalOriginRef = registerAllowedReferer(finalParsed.origin);
      }
    } catch {
      // keep initial
    }

    const html = await res.text();
    const unpacked = unpackPackerSafe(html);
    const combined = `${html}\n${unpacked}`;
    const {m3u8, mpd, mp4, webm, subtitles: subUrls} =
      findMediaUrlsInText(combined);

    const safeRef =
      sanitizeReferer(finalOriginRef) ||
      sanitizeReferer(initialOriginRef) ||
      'https://tooniboy.xyz/';

    const subtitles: ExtractedSubtitle[] = subUrls
      .slice(0, 6)
      .filter((u) => registerMediaHost(u))
      .map((u, idx) => ({
        label: `Subtitle ${idx + 1}`,
        lang: `sub${idx + 1}`,
        directUrl: u,
        url: buildProxyUrl(u, safeRef),
      }));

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
        // Skip obvious ad / preview / poster / trailer clips
        if (/(?:preview|trailer|thumb|sample|sprite)\.(?:mp4|webm|m3u8)/i.test(candidate)) {
          continue;
        }
        if (!(await isStreamReachable(candidate, safeRef))) continue;
        if (!registerMediaHost(candidate)) continue;
        const proxied = buildProxyUrl(candidate, safeRef, group.type);
        return {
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
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function extractDirectStreams(
  servers: ExtractorInputServer[]
): Promise<ExtractedStream[]> {
  if (!Array.isArray(servers) || servers.length === 0) return [];

  const tasks: Array<Promise<ExtractedStream | null>> = [];
  const seenUrls = new Set<string>();
  let genericCount = 0;

  for (const srv of servers) {
    const rawUrl = sanitizeUrl(srv?.link || srv?.url || '');
    if (!rawUrl || seenUrls.has(rawUrl)) continue;
    seenUrls.add(rawUrl);

    const parsed = parseSafeHttpsUrl(rawUrl);
    if (!parsed) continue;

    const label = (srv?.server || srv?.name || hostnameLabel(rawUrl, 'Direct'))
      .trim()
      .slice(0, 60);
    const meta = {
      language: srv?.language,
      source: srv?.source,
    };

    const directFmt = detectStreamFormat(rawUrl);
    if (directFmt !== 'embed') {
      if (registerMediaHost(rawUrl)) {
        const type: ExtractedStream['type'] =
          directFmt === 'hls' ||
          directFmt === 'dash' ||
          directFmt === 'mp4' ||
          directFmt === 'webm' ||
          directFmt === 'mkv'
            ? directFmt
            : 'mp4';
        tasks.push(
          Promise.resolve({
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
          })
        );
      }
      continue;
    }

    if (isHostMatch(rawUrl, 'blakiteapi.xyz')) {
      tasks.push(extractBlakiteStream(rawUrl, label, meta));
    } else if (isHostMatch(rawUrl, 'ravok.buzz')) {
      tasks.push(extractRavokStream(rawUrl, label, meta));
    } else if (isHostMatch(rawUrl, 'vidara.to')) {
      tasks.push(extractVidaraStream(rawUrl, label, meta));
    } else if (
      isHostMatch(rawUrl, 'rubystm.com') ||
      isHostMatch(rawUrl, 'rubyvod.com')
    ) {
      tasks.push(extractGenericEmbedStream(rawUrl, 'ruby', label, meta));
    } else if (
      isHostMatch(rawUrl, 'vidmoly.net') ||
      isHostMatch(rawUrl, 'vidmoly.biz')
    ) {
      tasks.push(extractGenericEmbedStream(rawUrl, 'vidmoly', label, meta));
    } else if (isHostMatch(rawUrl, 'voe.sx')) {
      tasks.push(extractGenericEmbedStream(rawUrl, 'voe', label, meta));
    } else if (
      isHostMatch(rawUrl, 'streamwish.com') ||
      isHostMatch(rawUrl, 'filemoon.sx') ||
      isHostMatch(rawUrl, 'lulustream.com') ||
      isHostMatch(rawUrl, 'doodstream.com') ||
      isHostMatch(rawUrl, 'mixdrop.ag') ||
      isHostMatch(rawUrl, 'streamtape.com')
    ) {
      tasks.push(
        extractGenericEmbedStream(
          rawUrl,
          hostnameLabel(rawUrl, 'generic').toLowerCase(),
          label,
          meta
        )
      );
    } else if (genericCount < 10) {
      genericCount += 1;
      tasks.push(
        extractGenericEmbedStream(
          rawUrl,
          hostnameLabel(rawUrl, 'embed').toLowerCase(),
          label,
          meta
        )
      );
    }
  }

  if (tasks.length === 0) return [];
  const settled = await Promise.allSettled(tasks);
  const sources: ExtractedStream[] = [];
  const seenDirect = new Set<string>();

  for (const item of settled) {
    if (item.status === 'fulfilled' && item.value) {
      const key = item.value.directUrl;
      if (seenDirect.has(key)) continue;
      seenDirect.add(key);
      sources.push(item.value);
    }
  }

  const rank = (s: ExtractedStream) => {
    if (s.host === 'ravok') return 0;
    if (s.host === 'blakite' && s.type === 'hls') return 1;
    if (s.host === 'vidara') return 2;
    if (s.type === 'hls') return 3;
    if (s.type === 'dash') return 4;
    if (s.host === 'blakite' && s.type === 'mp4') return 5;
    if (s.type === 'mp4') return 6;
    return 7;
  };

  sources.sort((a, b) => rank(a) - rank(b));
  return sources;
}
