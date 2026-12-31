import {NextRequest, NextResponse} from 'next/server';
import {
  parseDesiDubSearchHtml,
  resolveDesiDubEpisodeWatchUrl,
  resolveDesiDubWatchSidebarEpisode,
  parseDesiDubWatchEmbeds,
  sanitizeUrl,
  type DesiDubSearchItem,
} from '@/lib/mirrorbox-utils';

export const dynamic = 'force-dynamic';

const DEFAULT_DESIDUB_BASE = 'https://www.desidubanime.me';
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getDesiDubBase(): string {
  const configured = (process.env.DESIDUB_BASE_URL || '').trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // fall back to default
    }
  }
  return DEFAULT_DESIDUB_BASE;
}

function isAllowedDesiDubUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    const configuredHost = new URL(getDesiDubBase()).hostname.toLowerCase();
    return (
      host === 'desidubanime.me' ||
      host.endsWith('.desidubanime.me') ||
      host === configuredHost ||
      host.endsWith(`.${configuredHost}`)
    );
  } catch {
    return false;
  }
}

function isCloudflareChallenge(status: number, body: string, cfHeader?: string | null): boolean {
  if (cfHeader && cfHeader.toLowerCase().includes('challenge')) return true;
  if (status === 403 || status === 503) {
    const lower = body.toLowerCase();
    return (
      lower.includes('challenges.cloudflare.com') ||
      lower.includes('<title>just a moment...</title>') ||
      lower.includes('cf-browser-verification')
    );
  }
  return false;
}

interface FetchResult {
  text: string | null;
  cloudflareBlocked: boolean;
}

async function fetchViaFlareSolverr(
  url: string,
  timeoutMs = 15000
): Promise<string | null> {
  const solverUrl = (process.env.FLARESOLVERR_URL || '').trim();
  if (!solverUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(solverUrl, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        cmd: 'request.get',
        url,
        maxTimeout: Math.min(timeoutMs, 14000),
      }),
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const body = data?.solution?.response;
    if (typeof body === 'string' && body.length > 0) {
      return body;
    }
    return null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchViaCustomProxy(
  url: string,
  timeoutMs = 10000
): Promise<FetchResult> {
  const proxyTemplate = (process.env.DESIDUB_PROXY_URL || '').trim();
  if (!proxyTemplate) return {text: null, cloudflareBlocked: false};

  const proxiedUrl = proxyTemplate.includes('{url}')
    ? proxyTemplate.replace('{url}', encodeURIComponent(url))
    : `${proxyTemplate}${proxyTemplate.includes('?') ? '&' : '?'}url=${encodeURIComponent(url)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(proxiedUrl, {
      headers: {
        'User-Agent': process.env.DESIDUB_USER_AGENT?.trim() || DEFAULT_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8',
      },
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    const body = await res.text();
    if (isCloudflareChallenge(res.status, body, res.headers.get('cf-mitigated'))) {
      return {text: null, cloudflareBlocked: true};
    }
    if (!res.ok) return {text: null, cloudflareBlocked: false};
    return {text: body, cloudflareBlocked: false};
  } catch {
    clearTimeout(timer);
    return {text: null, cloudflareBlocked: false};
  }
}

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = 10000
): Promise<FetchResult> {
  const userAgent = process.env.DESIDUB_USER_AGENT?.trim() || DEFAULT_USER_AGENT;
  const cfCookie = (process.env.DESIDUB_CF_COOKIE || '').trim();
  const baseOrigin = getDesiDubBase();

  const headers: Record<string, string> = {
    'User-Agent': userAgent,
    Accept:
      'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    Referer: `${baseOrigin}/`,
  };
  if (cfCookie) {
    headers.Cookie = cfCookie;
  }

  let cloudflareBlocked = false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    const body = await res.text();
    if (isCloudflareChallenge(res.status, body, res.headers.get('cf-mitigated'))) {
      cloudflareBlocked = true;
    } else if (res.ok) {
      return {text: body, cloudflareBlocked: false};
    }
  } catch {
    clearTimeout(timer);
  }

  // Fallback 1: Custom proxy/relay if configured
  if (process.env.DESIDUB_PROXY_URL) {
    const proxied = await fetchViaCustomProxy(url, timeoutMs);
    if (proxied.text) return proxied;
    if (proxied.cloudflareBlocked) cloudflareBlocked = true;
  }

  // Fallback 2: FlareSolverr if configured
  if (cloudflareBlocked && process.env.FLARESOLVERR_URL) {
    const solved = await fetchViaFlareSolverr(url, Math.max(timeoutMs, 15000));
    if (solved) {
      return {text: solved, cloudflareBlocked: false};
    }
  }

  return {text: null, cloudflareBlocked};
}

export async function GET(req: NextRequest) {
  const {searchParams} = new URL(req.url);
  const action = (searchParams.get('action') || 'search').toLowerCase();
  const desidubBase = getDesiDubBase();

  if (action === 'search') {
    const query = (searchParams.get('q') || '').trim();
    if (!query) {
      return NextResponse.json({results: []});
    }

    const searchUrl = `${desidubBase}/wp-json/kiranime/v1/anime/search?query=${encodeURIComponent(query)}`;
    const primaryRes = await fetchTextWithTimeout(searchUrl, 9000);
    let results: DesiDubSearchItem[] = [];
    let blocked = primaryRes.cloudflareBlocked;

    if (primaryRes.text) {
      try {
        const parsed = JSON.parse(primaryRes.text);
        if (parsed && typeof parsed.result === 'string') {
          results = parseDesiDubSearchHtml(parsed.result);
        }
      } catch {
        // ignore JSON parse failure
      }
    }

    if (results.length === 0 && !blocked) {
      const wpUrl = `${desidubBase}/wp-json/wp/v2/anime?search=${encodeURIComponent(query)}&per_page=8`;
      const wpRes = await fetchTextWithTimeout(wpUrl, 8000);
      if (wpRes.cloudflareBlocked) blocked = true;
      if (wpRes.text) {
        try {
          const wpList = JSON.parse(wpRes.text);
          if (Array.isArray(wpList)) {
            results = wpList
              .filter((item: any) => item?.link)
              .map((item: any) => {
                const rawTitle = (item.title?.rendered || item.slug || 'Anime')
                  .replace(/&#039;/g, "'")
                  .replace(/&quot;/g, '"')
                  .replace(/&amp;/g, '&');
                const link = sanitizeUrl(item.link);
                const isMovie =
                  /\bmovie\b/i.test(rawTitle) ||
                  /-mov-/i.test(link) ||
                  /-movie/i.test(link);
                return {
                  title: rawTitle,
                  link,
                  image: null,
                  type: isMovie ? ('movie' as const) : ('series' as const),
                  source: 'DesiDubAnime' as const,
                };
              });
          }
        } catch {
          // ignore
        }
      }
    }

    return NextResponse.json({
      results,
      ...(blocked ? {blocked: true, reason: 'cloudflare_challenge'} : {}),
    });
  }

  if (action === 'resolve') {
    const rawUrl = sanitizeUrl(searchParams.get('url') || '');
    const episodeNum = Math.max(
      1,
      parseInt(searchParams.get('episode') || '1', 10) || 1
    );

    if (!rawUrl || !isAllowedDesiDubUrl(rawUrl)) {
      return NextResponse.json({streams: [], downloads: []});
    }

    if (rawUrl.includes('/watch/')) {
      const watchRes = await fetchTextWithTimeout(rawUrl, 10000);
      if (!watchRes.text) {
        return NextResponse.json({
          streams: [],
          downloads: [],
          ...(watchRes.cloudflareBlocked
            ? {blocked: true, reason: 'cloudflare_challenge'}
            : {}),
        });
      }
      const {streams, downloads} = parseDesiDubWatchEmbeds(watchRes.text);
      return NextResponse.json({watchUrl: rawUrl, streams, downloads});
    }

    const animeRes = await fetchTextWithTimeout(rawUrl, 10000);
    if (!animeRes.text) {
      return NextResponse.json({
        streams: [],
        downloads: [],
        ...(animeRes.cloudflareBlocked
          ? {blocked: true, reason: 'cloudflare_challenge'}
          : {}),
      });
    }

    const animeHtml = animeRes.text;
    const candidateWatchUrl = resolveDesiDubEpisodeWatchUrl(
      animeHtml,
      episodeNum
    );
    if (candidateWatchUrl && isAllowedDesiDubUrl(candidateWatchUrl)) {
      const candidateRes = await fetchTextWithTimeout(candidateWatchUrl, 10000);
      if (candidateRes.text) {
        const parsed = parseDesiDubWatchEmbeds(candidateRes.text);
        if (parsed.streams.length > 0) {
          return NextResponse.json({
            watchUrl: candidateWatchUrl,
            streams: parsed.streams,
            downloads: parsed.downloads,
          });
        }
      }
    }

    // Fallback for seasons with cumulative episode numbers (e.g., Episode 67 = Season 4 Episode 1):
    // Fetch the first available watch link on the anime page and resolve via its episode sidebar list.
    const anyWatchMatch = animeHtml.match(
      /href=["'](https?:\/\/(?:www\.)?desidubanime\.me\/watch\/[^"']+)["']/i
    );
    const firstWatchUrl = sanitizeUrl(anyWatchMatch?.[1] || '');
    if (firstWatchUrl && isAllowedDesiDubUrl(firstWatchUrl)) {
      const firstWatchRes = await fetchTextWithTimeout(firstWatchUrl, 10000);
      if (firstWatchRes.text) {
        const sidebarEpisodeUrl = resolveDesiDubWatchSidebarEpisode(
          firstWatchRes.text,
          episodeNum
        );
        if (sidebarEpisodeUrl && isAllowedDesiDubUrl(sidebarEpisodeUrl)) {
          const targetHtml =
            sidebarEpisodeUrl === firstWatchUrl
              ? firstWatchRes.text
              : (await fetchTextWithTimeout(sidebarEpisodeUrl, 10000)).text;
          if (targetHtml) {
            const {streams, downloads} = parseDesiDubWatchEmbeds(targetHtml);
            return NextResponse.json({
              watchUrl: sidebarEpisodeUrl,
              streams,
              downloads,
            });
          }
        }
      }
    }

    return NextResponse.json({streams: [], downloads: []});
  }

  if (action === 'home') {
    const homeRes = await fetchTextWithTimeout(`${desidubBase}/`, 10000);
    if (!homeRes.text) {
      return NextResponse.json({
        items: [],
        results: [],
        ...(homeRes.cloudflareBlocked
          ? {blocked: true, reason: 'cloudflare_challenge'}
          : {}),
      });
    }

    const html = homeRes.text;
    const items: Array<{
      title: string;
      link: string;
      image: string | null;
      type: 'movie' | 'series';
      season_tag: string | null;
      episode_tag: string | null;
      rating: string | null;
      source: 'DesiDubAnime';
    }> = [];
    const seen = new Set<string>();

    const articleRegex =
      /<article\s+class=["'][^"']*anime-card[\s\S]*?<\/article>/gi;
    let match: RegExpExecArray | null;
    while ((match = articleRegex.exec(html)) !== null) {
      const card = match[0];
      const seriesMatch = card.match(
        /https?:\/\/(?:www\.)?desidubanime\.me\/anime\/[^"'\s)]+/i
      );
      const watchMatch = card.match(
        /https?:\/\/(?:www\.)?desidubanime\.me\/watch\/[^"'\s)]+/i
      );
      const link = sanitizeUrl(watchMatch?.[0] || seriesMatch?.[0] || '');
      if (!link || seen.has(link)) continue;
      seen.add(link);

      const imgMatch = card.match(/<img[^>]+src=["']([^"']+)["']/i);
      const enTitleMatch = card.match(
        /group-data-\[language=jp\]\/body:hidden[^>]*>([^<]+)</i
      );
      const jpTitleMatch = card.match(
        /group-data-\[language=en\]\/body:hidden[^>]*>([^<]+)</i
      );
      const epMatch = card.match(/Ep\.\s*(\d+)/i);
      const ratingMatch = card.match(
        /text-yellow-400[\s\S]*?<\/svg>\s*([0-9.]+)/i
      );

      const title = (enTitleMatch?.[1] || jpTitleMatch?.[1] || '')
        .replace(/&#039;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .trim();
      if (!title) continue;

      const isMovie =
        /\bmovie\b/i.test(title) ||
        /-mov-/i.test(link) ||
        /-movie/i.test(link);

      const seasonDetect =
        `${title} ${link}`.match(/\bseason[-_\s]*(\d+)\b/i) ||
        `${title} ${link}`.match(/\b(\d+)(?:st|nd|rd|th)[-_\s]*season\b/i);
      const seasonNum = seasonDetect ? parseInt(seasonDetect[1], 10) || 1 : 1;

      items.push({
        title,
        link,
        image: imgMatch?.[1] ? sanitizeUrl(imgMatch[1]) : null,
        type: isMovie ? 'movie' : 'series',
        season_tag: `S${seasonNum}`,
        episode_tag: epMatch?.[1] ? `EP${epMatch[1]}` : 'EP1',
        rating: ratingMatch?.[1] || null,
        source: 'DesiDubAnime',
      });
      if (items.length >= 12) break;
    }

    return NextResponse.json({items, results: items});
  }

  return NextResponse.json({error: 'Unsupported action'}, {status: 400});
}
