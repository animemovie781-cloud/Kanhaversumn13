export interface ParsedAnimeId {
  source: 'anilist' | 'mal';
  id: number;
}

export interface StreamSubtitle {
  label: string;
  lang: string;
  url: string;
  directUrl?: string;
}

export interface StreamQuality {
  label: string;
  height: number;
  url: string;
  directUrl?: string;
}

export interface StreamItem {
  server: string;
  language?: string;
  link: string;
  is_bypassed?: boolean;
  source?: string;
  format?: StreamFormat;
  directUrl?: string;
  originalLink?: string;
  subtitles?: StreamSubtitle[];
  qualities?: StreamQuality[];
  isExtracted?: boolean;
}

export interface DownloadItem {
  server: string;
  language?: string;
  quality?: string;
  link: string;
  source?: string;
}

/**
 * Parses an AniList or MyAnimeList ID from a string or URL.
 */
export function parseAnimeId(raw?: string | null): ParsedAnimeId | null {
  if (!raw) return null;
  const e = raw.trim();

  const anilistUrl = e.match(/anilist\.co\/anime\/(\d+)/i);
  if (anilistUrl) {
    return {source: 'anilist', id: parseInt(anilistUrl[1], 10)};
  }

  const malUrl = e.match(/myanimelist\.net\/anime\/(\d+)/i);
  if (malUrl) {
    return {source: 'mal', id: parseInt(malUrl[1], 10)};
  }

  const anilistPrefix = e.match(/^(?:anilist|al)[:\-_/](\d+)$/i);
  if (anilistPrefix) {
    return {source: 'anilist', id: parseInt(anilistPrefix[1], 10)};
  }

  const malPrefix = e.match(/^(?:myanimelist|mal)[:\-_/](\d+)$/i);
  if (malPrefix) {
    return {source: 'mal', id: parseInt(malPrefix[1], 10)};
  }

  const alShort = e.match(/^al(\d+)$/i);
  if (alShort) {
    return {source: 'anilist', id: parseInt(alShort[1], 10)};
  }

  const malShort = e.match(/^mal(\d+)$/i);
  if (malShort) {
    return {source: 'mal', id: parseInt(malShort[1], 10)};
  }

  return null;
}

/**
 * Sanitizes a raw URL string.
 */
export function sanitizeUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .split(/\s+/)[0]
    .replace(/["'<>]+$/g, '');
}

/**
 * Normalizes a title for comparison by stripping bracketed/parenthesized tags and punctuation.
 */
export function normalizeForMatch(title?: string | null): string {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(
      /\([^)]*(?:dub|sub|hindi|english|japanese|multi|tv|movie)[^)]*\)/gi,
      ' '
    )
    .replace(/[-_:;,.!?'"/\\()[\]{}+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Cleans season/episode suffixes and audio language tags from a raw display title.
 */
export function cleanDisplayTitle(title?: string | null): string {
  if (!title) return '';
  return title
    .replace(/\s+\d+x\d+\b.*$/i, '')
    .replace(/\s+s\d+\s*e\d+\b.*$/i, '')
    .replace(/\s+season\s+\d+.*$/i, '')
    .replace(/\s+part\s+\d+.*$/i, '')
    .replace(/\s+ep(?:\.|isode)?\s*\d+.*$/i, '')
    .replace(
      /\([^)]*(?:dub|sub|hindi|english|japanese|multi|film|movie)[^)]*\)/gi,
      ''
    )
    .replace(/\[[^\]]*(?:dub|sub|hindi|english|japanese|multi)[^\]]*\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deduplication key for recent content items.
 */
export function deduplicateTitleKey(title?: string | null): string {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/\s+\d+x\d+\b.*$/i, '')
    .replace(/\s+s\d+\s*e\d+\b.*$/i, '')
    .replace(/\s+season\s+\d+.*$/i, '')
    .replace(/\s+part\s+\d+.*$/i, '')
    .replace(/\s+ep(?:\.|isode)?\s*\d+.*$/i, '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[-_:;,.!?'"/\\()[\]{}+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'in',
  'to',
  'and',
  'for',
  'on',
  'at',
  'by',
  'from',
]);

export function tokenizeTitle(title?: string | null): string[] {
  return normalizeForMatch(title)
    .split(' ')
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

/**
 * Computes a similarity score (0 - 100) between a candidate title and target titles.
 */
export function scoreTitleMatch(candidate: string, targets: string[]): number {
  const normCandidate = normalizeForMatch(candidate);
  if (!normCandidate) return 0;
  const candidateTokens = tokenizeTitle(candidate);
  let bestScore = 0;

  for (const target of targets) {
    const normTarget = normalizeForMatch(target);
    if (!normTarget) continue;
    if (normCandidate === normTarget) return 100;

    if (
      normCandidate.startsWith(normTarget) ||
      normTarget.startsWith(normCandidate)
    ) {
      bestScore = Math.max(bestScore, 88);
    } else if (
      normCandidate.includes(normTarget) ||
      normTarget.includes(normCandidate)
    ) {
      bestScore = Math.max(bestScore, 78);
    }

    const targetTokens = tokenizeTitle(target);
    if (targetTokens.length > 0 && candidateTokens.length > 0) {
      const matched = targetTokens.filter((tok) =>
        candidateTokens.includes(tok)
      ).length;
      const targetRatio = matched / targetTokens.length;
      const candidateRatio = matched / candidateTokens.length;
      if (targetRatio === 1 && candidateRatio >= 0.5) {
        bestScore = Math.max(bestScore, 85);
      } else if (targetRatio >= 0.75 && candidateRatio >= 0.4) {
        bestScore = Math.max(bestScore, Math.round(targetRatio * 75));
      } else if (targetRatio >= 0.5 && matched >= 2) {
        bestScore = Math.max(bestScore, Math.round(targetRatio * 60));
      }
    }
  }

  return bestScore;
}

/**
 * Extracts season and episode numbers from tags or URLs.
 */
export function extractSeasonEpisode(item: {
  title?: string | null;
  season_tag?: string | null;
  episode_tag?: string | null;
  link?: string | null;
}): {season: number; episode: number} {
  let season = 1;
  let episode = 1;

  if (item.season_tag) {
    const m = item.season_tag.match(/(\d+)/);
    if (m) season = parseInt(m[1], 10) || 1;
  }
  if (item.episode_tag) {
    const m = item.episode_tag.match(/(\d+)/);
    if (m) episode = parseInt(m[1], 10) || 1;
  }
  const combined = `${item.title || ''} ${item.link || ''}`;
  if (!item.season_tag || item.season_tag === 'S1') {
    const sm =
      combined.match(/\bseason[-_\s]*(\d+)\b/i) ||
      combined.match(/\b(\d+)(?:st|nd|rd|th)[-_\s]*season\b/i);
    if (sm) {
      season = parseInt(sm[1], 10) || season;
    }
  }
  if (item.link) {
    const m = item.link.match(/-(\d+)x(\d+)\/?$/i);
    if (m) {
      season = parseInt(m[1], 10) || season;
      episode = parseInt(m[2], 10) || episode;
    } else if (!item.episode_tag) {
      const epM = item.link.match(/-episode-(\d+)\/?$/i);
      if (epM) {
        episode = parseInt(epM[1], 10) || episode;
      }
    }
  }

  return {season, episode};
}

/**
 * Extracts a clean slug from a stream/series link.
 */
export function extractSlugFromLink(link: string, fallback: string): string {
  try {
    const parts = link.replace(/\/+$/, '').split('/');
    const last = (parts[parts.length - 1] || '').replace(/-\d+x\d+$/i, '');
    if (last) return last;
  } catch {
    // ignore
  }
  return fallback;
}

/**
 * Converts a series URL (https://domain/series/slug) into a direct episode URL (https://domain/episode/slug-1x1/).
 */
export function buildDirectEpisodeUrl(
  seriesUrl: string,
  season: number,
  episode: number
): string | null {
  try {
    const cleaned = sanitizeUrl(seriesUrl).replace(/\/+$/, '');
    const m = cleaned.match(/^(https?:\/\/[^/]+)\/series\/([^/]+)$/i);
    if (!m) return null;
    const [, origin, slug] = m;
    return `${origin}/episode/${slug}-${season}x${episode}/`;
  } catch {
    return null;
  }
}

/**
 * Formats server name and audio language for the player dropdown.
 */
export function formatServerLabel(
  stream: {server?: string; language?: string},
  index: number
): string {
  const base = (stream.server || `Server ${index + 1}`).trim();
  if (!stream.language) return base;
  const lang = stream.language.trim();
  const lowerBase = base.toLowerCase();
  const lowerLang = lang.toLowerCase();
  if (lowerBase.includes(`(${lowerLang})`) || lowerBase.includes(` ${lowerLang}`)) {
    return base;
  }
  return `${base} (${lang})`;
}

/**
 * Normalizes a server name for preference matching.
 */
export function normalizeServerKey(name?: string | null): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/\[.*?\]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export type StreamFormat = 'hls' | 'dash' | 'mp4' | 'mkv' | 'webm' | 'embed';

/**
 * Detects whether a stream URL is a direct media/manifest stream (HLS, DASH, MP4, MKV, WebM)
 * or an iframe embed page.
 */
export function detectStreamFormat(
  rawUrl?: string | null,
  contentType?: string | null
): StreamFormat {
  const mime = (contentType || '').toLowerCase();
  if (
    mime.includes('application/vnd.apple.mpegurl') ||
    mime.includes('application/x-mpegurl') ||
    mime.includes('audio/mpegurl')
  ) {
    return 'hls';
  }
  if (mime.includes('application/dash+xml')) {
    return 'dash';
  }
  if (mime.includes('video/x-matroska') || mime.includes('application/x-matroska')) {
    return 'mkv';
  }
  if (mime.includes('video/webm')) {
    return 'webm';
  }
  if (mime.includes('video/mp4') || mime.includes('video/quicktime')) {
    return 'mp4';
  }

  if (!rawUrl || typeof rawUrl !== 'string') return 'embed';
  const clean = rawUrl.trim();
  if (!clean) return 'embed';

  let pathname = clean;
  let search = '';
  try {
    const parsed = new URL(clean, 'https://example.com');
    pathname = parsed.pathname;
    search = parsed.search;
  } catch {
    const qIdx = clean.indexOf('?');
    pathname = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
    search = qIdx >= 0 ? clean.slice(qIdx) : '';
  }

  const lowerPath = pathname.toLowerCase();
  const lowerQuery = search.toLowerCase();

  if (
    /\/api\/hls-master\/(?:inline|[a-f0-9]+)/i.test(lowerPath) ||
    /\.m3u8?$/i.test(lowerPath) ||
    /[?&](?:format|type|ext|mime)=(?:hls|m3u8|application\/x-mpegurl)/i.test(
      lowerQuery
    ) ||
    /\/(?:master|playlist|index)\.m3u8/i.test(lowerPath)
  ) {
    return 'hls';
  }

  if (
    /\.mpd$/i.test(lowerPath) ||
    /[?&](?:format|type|ext|mime)=(?:dash|mpd|application\/dash\+xml)/i.test(
      lowerQuery
    ) ||
    /\/manifest\.mpd/i.test(lowerPath)
  ) {
    return 'dash';
  }

  if (
    /\.mkv$/i.test(lowerPath) ||
    /[?&](?:format|type|ext)=mkv\b/i.test(lowerQuery)
  ) {
    return 'mkv';
  }

  if (
    /\.webm$/i.test(lowerPath) ||
    /[?&](?:format|type|ext)=webm\b/i.test(lowerQuery)
  ) {
    return 'webm';
  }

  if (
    /\.(?:mp4|m4v|mov)$/i.test(lowerPath) ||
    /[?&](?:format|type|ext)=(?:mp4|m4v|mov)\b/i.test(lowerQuery)
  ) {
    return 'mp4';
  }

  // Inspect filename-bearing query params (e.g. Workers ?id=...&name=movie_1080p.mkv)
  if (search) {
    try {
      const params = new URLSearchParams(search);
      for (const key of ['name', 'filename', 'file', 'title']) {
        const val = (params.get(key) || '').trim().toLowerCase();
        if (!val) continue;
        if (/\.m3u8?$/.test(val)) return 'hls';
        if (/\.mpd$/.test(val)) return 'dash';
        if (/\.mkv$/.test(val)) return 'mkv';
        if (/\.webm$/.test(val)) return 'webm';
        if (/\.(?:mp4|m4v|mov)$/.test(val)) return 'mp4';
      }
    } catch {
      // ignore malformed query string
    }
  }

  // Inspect nested ?url= target when pointing at /api/hls-proxy
  if (lowerPath.startsWith('/api/hls-proxy')) {
    try {
      const params = new URLSearchParams(search);
      const inner = params.get('url');
      if (inner && inner !== clean) {
        return detectStreamFormat(inner);
      }
    } catch {
      // ignore
    }
  }

  return 'embed';
}

export function isDirectStreamUrl(
  rawUrl?: string | null,
  contentType?: string | null
): boolean {
  return detectStreamFormat(rawUrl, contentType) !== 'embed';
}

export function getStreamFormatBadge(
  rawUrl?: string | null,
  contentType?: string | null
): {
  format: StreamFormat;
  label: string;
  isDirect: boolean;
} {
  const format = detectStreamFormat(rawUrl, contentType);
  switch (format) {
    case 'hls':
      return {format, label: 'M3U8', isDirect: true};
    case 'dash':
      return {format, label: 'DASH', isDirect: true};
    case 'mp4':
      return {format, label: 'MP4', isDirect: true};
    case 'mkv':
      return {format, label: 'MKV', isDirect: true};
    case 'webm':
      return {format, label: 'WEBM', isDirect: true};
    case 'embed':
    default:
      return {format: 'embed', label: 'EMBED', isDirect: false};
  }
}

/**
 * Finds the best matching stream index given a preferred server name.
 * When no preference matches (or none is saved), prioritizes direct video/manifest streams over iframe embeds.
 */
export function findPreferredServerIndex(
  streams: Array<{server?: string; link?: string}>,
  preferredServer?: string | null
): number {
  if (!streams || streams.length === 0) return 0;

  const firstDirectIdx = streams.findIndex((item) =>
    isDirectStreamUrl(item.link)
  );
  const fallbackIdx = firstDirectIdx !== -1 ? firstDirectIdx : 0;

  const trimmed = preferredServer?.trim();
  if (!trimmed) return fallbackIdx;
  const normPref = normalizeServerKey(trimmed);
  if (!normPref) return fallbackIdx;

  const exactIdx = streams.findIndex((item, idx) => {
    const label = item.server || `Server ${idx + 1}`;
    return normalizeServerKey(label) === normPref;
  });
  if (exactIdx !== -1) return exactIdx;

  const partialIdx = streams.findIndex((item, idx) => {
    const label = item.server || `Server ${idx + 1}`;
    const normLabel = normalizeServerKey(label);
    return (
      normLabel.length >= 3 &&
      (normLabel.includes(normPref) || normPref.includes(normLabel))
    );
  });
  return partialIdx !== -1 ? partialIdx : fallbackIdx;
}

const FALLBACK_DL_STYLES = [
  {
    bg: 'bg-[#06b6d4] hover:bg-[#0891b2] active:bg-[#0e7490]',
    shadow: 'shadow-cyan-500/25',
  },
  {
    bg: 'bg-[#eab308] hover:bg-[#ca8a04] active:bg-[#a16207]',
    shadow: 'shadow-amber-500/25',
  },
  {
    bg: 'bg-[#10b981] hover:bg-[#059669] active:bg-[#047857]',
    shadow: 'shadow-emerald-500/25',
  },
  {
    bg: 'bg-[#f43f5e] hover:bg-[#e11d48] active:bg-[#be123c]',
    shadow: 'shadow-rose-500/25',
  },
  {
    bg: 'bg-[#6366f1] hover:bg-[#4f46e5] active:bg-[#4338ca]',
    shadow: 'shadow-indigo-500/25',
  },
];

export function getDownloadServerStyle(
  serverName: string,
  index: number
): {bg: string; shadow: string; iconType: 'play' | 'file'} {
  const s = (serverName || '').toLowerCase().replace(/[\s\-_]/g, '');
  if (s.includes('filemoon') || s.includes('streamp2p') || s.includes('p2p')) {
    return {
      bg: 'bg-[#06b6d4] hover:bg-[#0891b2] active:bg-[#0e7490]',
      shadow: 'shadow-cyan-500/25',
      iconType: 'play',
    };
  }
  if (
    s.includes('upnshare') ||
    s.includes('rpmshare') ||
    s.includes('mixdrop') ||
    s.includes('share')
  ) {
    return {
      bg: 'bg-[#eab308] hover:bg-[#ca8a04] active:bg-[#a16207]',
      shadow: 'shadow-amber-500/25',
      iconType: 'play',
    };
  }
  if (
    s.includes('sendcm') ||
    s.includes('send') ||
    s.includes('drive') ||
    s.includes('mega') ||
    s.includes('mediafire')
  ) {
    return {
      bg: 'bg-[#10b981] hover:bg-[#059669] active:bg-[#047857]',
      shadow: 'shadow-emerald-500/25',
      iconType: 'file',
    };
  }
  if (
    s.includes('earnvids') ||
    s.includes('earn') ||
    s.includes('direct') ||
    s.includes('fast')
  ) {
    return {
      bg: 'bg-[#10b981] hover:bg-[#059669] active:bg-[#047857]',
      shadow: 'shadow-emerald-500/25',
      iconType: 'play',
    };
  }
  if (s.includes('streamwish') || s.includes('wish') || s.includes('dood')) {
    return {
      bg: 'bg-[#f43f5e] hover:bg-[#e11d48] active:bg-[#be123c]',
      shadow: 'shadow-rose-500/25',
      iconType: 'play',
    };
  }
  if (
    s.includes('voe') ||
    s.includes('streamtape') ||
    s.includes('tape') ||
    s.includes('vidara') ||
    s.includes('mp4upload')
  ) {
    return {
      bg: 'bg-[#6366f1] hover:bg-[#4f46e5] active:bg-[#4338ca]',
      shadow: 'shadow-indigo-500/25',
      iconType: 'play',
    };
  }
  const fallback = FALLBACK_DL_STYLES[index % FALLBACK_DL_STYLES.length];
  return {
    bg: fallback.bg,
    shadow: fallback.shadow,
    iconType: 'play',
  };
}

export interface DesiDubSearchItem {
  title: string;
  altTitle?: string;
  link: string;
  image: string | null;
  type: 'movie' | 'series';
  source: 'DesiDubAnime';
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#8211;/g, '-')
    .replace(/&#8217;/g, "'")
    .trim();
}

export function decodeBase64Safe(b64: string): string {
  try {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(b64, 'base64').toString('utf-8');
    }
    if (typeof atob !== 'undefined') {
      return atob(b64);
    }
  } catch {
    // ignore
  }
  return '';
}

/**
 * Parses the HTML snippet returned by DesiDubAnime's `/wp-json/kiranime/v1/anime/search` endpoint.
 */
export function parseDesiDubSearchHtml(html: string): DesiDubSearchItem[] {
  if (!html || typeof html !== 'string') return [];
  const results: DesiDubSearchItem[] = [];
  const seen = new Set<string>();

  const anchorRegex =
    /<a\s+href=["'](https?:\/\/(?:www\.)?desidubanime\.me\/anime\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = anchorRegex.exec(html)) !== null) {
    const link = sanitizeUrl(match[1]);
    const inner = match[2] || '';
    if (!link || seen.has(link)) continue;
    seen.add(link);

    const imgMatch = inner.match(/<img[^>]+src=["']([^"']+)["']/i);
    const altMatch = inner.match(/<img[^>]+alt=["']([^"']+)["']/i);
    const enMatch = inner.match(
      /group-data-\[language=jp\]\/body:hidden[^>]*>([^<]+)</i
    );
    const jpMatch = inner.match(
      /group-data-\[language=en\]\/body:hidden[^>]*>([^<]+)</i
    );
    const typeMatch = inner.match(
      /<span\s+class=["']uppercase["']>\s*([^<]+?)\s*<\/span>/i
    );

    const enTitle = decodeHtmlEntities(enMatch?.[1] || '');
    const jpTitle = decodeHtmlEntities(jpMatch?.[1] || altMatch?.[1] || '');
    const title = enTitle || jpTitle || 'Untitled';
    const rawType = (typeMatch?.[1] || '').trim().toLowerCase();
    const isMovie =
      rawType === 'movie' ||
      /\bmovie\b/i.test(title) ||
      /-mov-/i.test(link) ||
      /-movie/i.test(link);

    results.push({
      title,
      altTitle: jpTitle && jpTitle !== title ? jpTitle : undefined,
      link,
      image: imgMatch?.[1] ? sanitizeUrl(imgMatch[1]) : null,
      type: isMovie ? 'movie' : 'series',
      source: 'DesiDubAnime',
    });
  }

  return results;
}

/**
 * Resolves the target `/watch/...` episode URL from a DesiDubAnime `/anime/...` page HTML.
 */
export function resolveDesiDubEpisodeWatchUrl(
  animePageHtml: string,
  targetEpisode = 1
): string | null {
  if (!animePageHtml) return null;
  const epNum = Math.max(1, Number(targetEpisode) || 1);

  const watchLinks: string[] = [];
  const linkRegex =
    /href=["'](https?:\/\/(?:www\.)?desidubanime\.me\/watch\/[^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(animePageHtml)) !== null) {
    const clean = sanitizeUrl(match[1]);
    if (clean && !watchLinks.includes(clean)) {
      watchLinks.push(clean);
    }
  }

  if (watchLinks.length === 0) return null;

  const exactRegex = new RegExp(`-episode-0*${epNum}\\/?$`, 'i');
  const exact = watchLinks.find((u) => exactRegex.test(u));
  if (exact) return exact;

  for (const link of watchLinks) {
    const patternMatch = link.match(/^(https?:\/\/[^/]+\/watch\/.+?-episode-)\d+(\/?)$/i);
    if (patternMatch) {
      return `${patternMatch[1]}${epNum}${patternMatch[2] || '/'}`;
    }
  }

  return epNum === 1 ? watchLinks[watchLinks.length - 1] || watchLinks[0] : null;
}

/**
 * Resolves the target `/watch/...` URL from a DesiDubAnime watch page sidebar (`data-episode-search-query`),
 * supporting both season-relative episode numbers (1..N) and cumulative episode numbers (e.g. 67..83).
 */
export function resolveDesiDubWatchSidebarEpisode(
  watchPageHtml: string,
  targetEpisode = 1
): string | null {
  if (!watchPageHtml) return null;
  const epNum = Math.max(1, Number(targetEpisode) || 1);

  const itemRegex =
    /<a[^>]+href=["'](https?:\/\/(?:www\.)?desidubanime\.me\/watch\/[^"']+)["'][^>]*data-episode-search-query=["']([^"']+)["']/gi;
  const items: Array<{url: string; queryNum: number}> = [];
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(watchPageHtml)) !== null) {
    const url = sanitizeUrl(match[1]);
    const qNum = parseInt(match[2], 10);
    if (url && !isNaN(qNum)) {
      items.push({url, queryNum: qNum});
    }
  }

  if (items.length === 0) return null;

  const byRelativeQuery = items.find((i) => i.queryNum === epNum);
  if (byRelativeQuery) return byRelativeQuery.url;

  const exactSlugRegex = new RegExp(`-episode-0*${epNum}\\/?$`, 'i');
  const byCumulativeSlug = items.find((i) => exactSlugRegex.test(i.url));
  if (byCumulativeSlug) return byCumulativeSlug.url;

  if (epNum >= 1 && epNum <= items.length) {
    return items[epNum - 1].url;
  }

  return null;
}

/**
 * Parses Base64 `data-embed-id` server spans and fallback iframe from a DesiDubAnime `/watch/...` page.
 */
export function parseDesiDubWatchEmbeds(watchHtml: string): {
  streams: StreamItem[];
  downloads: DownloadItem[];
} {
  if (!watchHtml) return {streams: [], downloads: []};
  const streams: StreamItem[] = [];
  const downloads: DownloadItem[] = [];
  const seenLinks = new Set<string>();

  const embedRegex =
    /<span[^>]+data-embed-id=["']([^"':]+):([^"']+)["'][^>]*>([\s\S]*?)<\/span>/gi;
  let match: RegExpExecArray | null;

  while ((match = embedRegex.exec(watchHtml)) !== null) {
    const rawNameB64 = match[1].trim();
    const rawValB64 = match[2].trim();
    const labelText = match[3].replace(/<[^>]*>/g, '').trim();

    const decodedName = decodeBase64Safe(rawNameB64).trim();
    const decodedVal = decodeBase64Safe(rawValB64).trim();
    if (!decodedVal) continue;

    let embedUrl = '';
    const iframeSrcMatch = decodedVal.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframeSrcMatch?.[1]) {
      embedUrl = iframeSrcMatch[1].trim();
    } else if (/^(https?:)?\/\//i.test(decodedVal)) {
      embedUrl = decodedVal;
    }

    if (embedUrl.startsWith('//')) {
      embedUrl = `https:${embedUrl}`;
    }
    embedUrl = sanitizeUrl(embedUrl);
    if (!embedUrl || seenLinks.has(embedUrl)) continue;
    seenLinks.add(embedUrl);

    const isSub = /sub$/i.test(decodedName);
    const cleanServerName =
      labelText ||
      decodedName.replace(/(?:dub|sub)$/i, '').trim() ||
      'DesiDub Server';
    const language = isSub ? 'Sub' : 'Dub';

    streams.push({
      server: cleanServerName,
      language,
      link: embedUrl,
      source: 'DesiDubAnime',
    });

    downloads.push({
      server: cleanServerName,
      language,
      quality: '1080p',
      link: embedUrl,
      source: 'DesiDubAnime',
    });
  }

  if (streams.length === 0) {
    const boxMatch = watchHtml.match(
      /class=["'][^"']*episode-player-box[^"']*["'][\s\S]*?<iframe[^>]+src=["']([^"']+)["']/i
    );
    if (boxMatch?.[1]) {
      let url = boxMatch[1].trim();
      if (url.startsWith('//')) url = `https:${url}`;
      url = sanitizeUrl(url);
      if (url) {
        streams.push({
          server: 'Mirror',
          language: 'Dub',
          link: url,
          source: 'DesiDubAnime',
        });
        downloads.push({
          server: 'Mirror',
          language: 'Dub',
          quality: '1080p',
          link: url,
          source: 'DesiDubAnime',
        });
      }
    }
  }

  return {streams, downloads};
}

