import {NextRequest, NextResponse} from 'next/server';
import {
  CHROME_UA,
  PROXY_BASE,
  isAllowedMediaUrl,
  isAllowedRedirectUrl,
  rewriteM3u8Playlist,
  rewriteMpdManifest,
  sanitizeReferer,
} from '@/lib/stream-extractor';

export const dynamic = 'force-dynamic';

const EXT_M3U_PREFIX = new Uint8Array([35, 69, 88, 84, 77, 51, 85]); // #EXTM3U

async function fetchAllowedUpstream(
  initialUrl: string,
  initialSig: string | null,
  headers: Record<string, string>,
  maxRedirects = 2
): Promise<{blocked: boolean; res: Response | null; finalUrl: string}> {
  let currentUrl = initialUrl;

  for (let i = 0; i <= maxRedirects; i++) {
    const allowed =
      i === 0
        ? isAllowedMediaUrl(currentUrl, initialSig)
        : isAllowedRedirectUrl(currentUrl, initialUrl, initialSig);
    if (!allowed) {
      return {blocked: true, res: null, finalUrl: currentUrl};
    }

    const res = await fetch(currentUrl, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return {blocked: false, res, finalUrl: currentUrl};
      }
      let nextUrl: string;
      try {
        nextUrl = new URL(location, currentUrl).href;
      } catch {
        return {blocked: true, res: null, finalUrl: currentUrl};
      }
      if (!isAllowedRedirectUrl(nextUrl, initialUrl, initialSig)) {
        return {blocked: true, res: null, finalUrl: nextUrl};
      }
      currentUrl = nextUrl;
      continue;
    }

    return {blocked: false, res, finalUrl: currentUrl};
  }

  return {blocked: true, res: null, finalUrl: currentUrl};
}

function getEffectiveFilename(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    for (const key of ['name', 'filename', 'file', 'title']) {
      const v = (parsed.searchParams.get(key) || '').trim().toLowerCase();
      if (v) return v;
    }
    return parsed.pathname.toLowerCase();
  } catch {
    return rawUrl.toLowerCase();
  }
}

function guessMediaContentType(
  pathname: string,
  effectiveName: string,
  upstreamType: string,
  formatHint?: string | null
): string {
  const probe = (name: string) => {
    if (name.endsWith('.mp4') || name.endsWith('.m4v')) return 'video/mp4';
    if (name.endsWith('.m4s')) return 'video/iso.segment';
    if (name.endsWith('.webm')) return 'video/webm';
    if (name.endsWith('.mkv')) return 'video/x-matroska';
    if (name.endsWith('.aac')) return 'audio/aac';
    if (name.endsWith('.mp3')) return 'audio/mpeg';
    if (name.endsWith('.ts')) return 'video/mp2t';
    return '';
  };
  const fromPath = probe(pathname);
  if (fromPath) return fromPath;
  const fromQuery = probe(effectiveName);
  if (fromQuery) return fromQuery;
  if (upstreamType.includes('video/') || upstreamType.includes('audio/')) {
    return upstreamType;
  }
  const hint = (formatHint || '').toLowerCase();
  if (hint === 'mkv') return 'video/x-matroska';
  if (hint === 'mp4') return 'video/mp4';
  if (hint === 'webm') return 'video/webm';
  return 'video/mp2t';
}

function copyRangeHeaders(upstream: Response, out: Headers) {
  const contentRange = upstream.headers.get('content-range');
  const acceptRanges = upstream.headers.get('accept-ranges');
  const contentLength = upstream.headers.get('content-length');
  if (contentRange) out.set('Content-Range', contentRange);
  if (acceptRanges) out.set('Accept-Ranges', acceptRanges);
  if (contentLength) out.set('Content-Length', contentLength);
}

export async function GET(req: NextRequest) {
  const {searchParams} = new URL(req.url);
  const targetUrl = (searchParams.get('url') || '').trim();
  const sig = searchParams.get('sig');
  const formatHint = searchParams.get('format');

  if (!isAllowedMediaUrl(targetUrl, sig)) {
    return NextResponse.json(
      {success: false, error: 'Stream host not allowed'},
      {status: 403}
    );
  }

  const safeRef = sanitizeReferer(searchParams.get('ref') || '');
  const reqHeaders: Record<string, string> = {
    'User-Agent': CHROME_UA,
    Accept: '*/*',
  };
  if (safeRef) {
    reqHeaders.Referer = safeRef;
  }

  const rangeHeader = (req.headers.get('range') || '').trim();
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
    reqHeaders.Range = rangeHeader;
  }

  try {
    const {blocked, res: upstream, finalUrl} = await fetchAllowedUpstream(
      targetUrl,
      sig,
      reqHeaders
    );

    if (blocked || !upstream) {
      return NextResponse.json(
        {success: false, error: 'Stream redirect blocked'},
        {status: 403}
      );
    }

    if (!upstream.ok && upstream.status !== 206) {
      return new NextResponse(null, {
        status: upstream.status === 404 ? 404 : 502,
      });
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    let pathname = '';
    try {
      pathname = new URL(finalUrl).pathname.toLowerCase();
    } catch {
      pathname = '';
    }

    const effectiveName = getEffectiveFilename(finalUrl);
    const isLikelyPlaylist =
      contentType.includes('mpegurl') ||
      pathname.endsWith('.m3u8') ||
      pathname.endsWith('.m3u') ||
      effectiveName.endsWith('.m3u8');
    const isDashManifest =
      contentType.includes('application/dash+xml') ||
      pathname.endsWith('.mpd') ||
      effectiveName.endsWith('.mpd');
    const isSubtitle =
      contentType.includes('text/vtt') || pathname.endsWith('.vtt');

    if (isLikelyPlaylist) {
      const playlistText = await upstream.text();
      const rewritten = rewriteM3u8Playlist(
        playlistText,
        finalUrl,
        safeRef,
        PROXY_BASE
      );
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    if (isDashManifest) {
      const mpdText = await upstream.text();
      const rewritten = rewriteMpdManifest(
        mpdText,
        finalUrl,
        safeRef,
        PROXY_BASE
      );
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          'Content-Type': 'application/dash+xml; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    if (isSubtitle) {
      const vttText = await upstream.text();
      return new NextResponse(vttText, {
        status: 200,
        headers: {
          'Content-Type': 'text/vtt; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    const isKnownSegment =
      pathname.endsWith('.js') ||
      pathname.endsWith('.ts') ||
      pathname.endsWith('.m4s') ||
      pathname.endsWith('.mp4') ||
      pathname.endsWith('.m4v') ||
      pathname.endsWith('.webm') ||
      pathname.endsWith('.mkv') ||
      pathname.endsWith('.aac') ||
      effectiveName.endsWith('.mp4') ||
      effectiveName.endsWith('.m4v') ||
      effectiveName.endsWith('.webm') ||
      effectiveName.endsWith('.mkv') ||
      contentType.includes('video/mp2t') ||
      contentType.includes('video/mp4') ||
      contentType.includes('video/webm') ||
      contentType.includes('video/x-matroska');

    if (!isKnownSegment && upstream.body) {
      const reader = upstream.body.getReader();
      const first = await reader.read();
      if (first.done) {
        return new NextResponse(null, {status: upstream.status});
      }
      const firstChunk = first.value;
      const headText = new TextDecoder().decode(firstChunk.subarray(0, 96)).trimStart();
      const startsWithExtM3u =
        (firstChunk.length >= EXT_M3U_PREFIX.length &&
          EXT_M3U_PREFIX.every((b, i) => firstChunk[i] === b)) ||
        headText.startsWith('#EXTM3U');

      if (startsWithExtM3u) {
        const chunks: Uint8Array[] = [firstChunk];
        while (true) {
          const next = await reader.read();
          if (next.done) break;
          chunks.push(next.value);
        }
        const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
        const merged = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        const playlistText = new TextDecoder().decode(merged);
        const rewritten = rewriteM3u8Playlist(
          playlistText,
          finalUrl,
          safeRef,
          PROXY_BASE
        );
        return new NextResponse(rewritten, {
          status: 200,
          headers: {
            'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }

      if (headText.startsWith('<?xml') || headText.includes('<MPD')) {
        const chunks: Uint8Array[] = [firstChunk];
        while (true) {
          const next = await reader.read();
          if (next.done) break;
          chunks.push(next.value);
        }
        const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
        const merged = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        const xmlText = new TextDecoder().decode(merged);
        if (xmlText.includes('<MPD')) {
          const rewritten = rewriteMpdManifest(
            xmlText,
            finalUrl,
            safeRef,
            PROXY_BASE
          );
          return new NextResponse(rewritten, {
            status: 200,
            headers: {
              'Content-Type': 'application/dash+xml; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          });
        }
        const resHeaders = new Headers({
          'Content-Type': guessMediaContentType(
            pathname,
            effectiveName,
            contentType,
            formatHint
          ),
          'Cache-Control': 'public, max-age=3600',
        });
        copyRangeHeaders(upstream, resHeaders);
        return new NextResponse(merged, {
          status: upstream.status,
          headers: resHeaders,
        });
      }

      const passthrough = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(firstChunk);
        },
        async pull(controller) {
          const next = await reader.read();
          if (next.done) {
            controller.close();
            return;
          }
          controller.enqueue(next.value);
        },
        cancel() {
          reader.cancel().catch(() => {});
        },
      });

      const resHeaders = new Headers({
        'Content-Type': guessMediaContentType(
          pathname,
          effectiveName,
          contentType,
          formatHint
        ),
        'Cache-Control': 'public, max-age=3600',
      });
      copyRangeHeaders(upstream, resHeaders);
      return new NextResponse(passthrough, {
        status: upstream.status,
        headers: resHeaders,
      });
    }

    const resHeaders = new Headers({
      'Content-Type': guessMediaContentType(
        pathname,
        effectiveName,
        contentType,
        formatHint
      ),
      'Cache-Control': 'public, max-age=3600',
    });
    copyRangeHeaders(upstream, resHeaders);
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch {
    return NextResponse.json(
      {success: false, error: 'Failed to fetch stream'},
      {status: 502}
    );
  }
}
