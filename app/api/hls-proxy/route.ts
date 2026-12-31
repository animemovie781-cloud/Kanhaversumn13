import {NextRequest, NextResponse} from 'next/server';
import {
  CHROME_UA,
  PROXY_BASE,
  isAllowedMediaUrl,
  rewriteM3u8Playlist,
  rewriteMpdManifest,
  sanitizeReferer,
} from '@/lib/stream-extractor';

export const dynamic = 'force-dynamic';

const EXT_M3U_PREFIX = new Uint8Array([35, 69, 88, 84, 77, 51, 85]); // #EXTM3U

async function fetchAllowedUpstream(
  initialUrl: string,
  headers: Record<string, string>,
  maxRedirects = 2
): Promise<{blocked: boolean; res: Response | null; finalUrl: string}> {
  let currentUrl = initialUrl;

  for (let i = 0; i <= maxRedirects; i++) {
    if (!isAllowedMediaUrl(currentUrl)) {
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
      if (!isAllowedMediaUrl(nextUrl)) {
        return {blocked: true, res: null, finalUrl: nextUrl};
      }
      currentUrl = nextUrl;
      continue;
    }

    return {blocked: false, res, finalUrl: currentUrl};
  }

  return {blocked: true, res: null, finalUrl: currentUrl};
}

function guessMediaContentType(pathname: string, upstreamType: string): string {
  if (pathname.endsWith('.mp4') || pathname.endsWith('.m4v')) return 'video/mp4';
  if (pathname.endsWith('.m4s')) return 'video/iso.segment';
  if (pathname.endsWith('.webm')) return 'video/webm';
  if (pathname.endsWith('.mkv')) return 'video/x-matroska';
  if (pathname.endsWith('.aac')) return 'audio/aac';
  if (pathname.endsWith('.mp3')) return 'audio/mpeg';
  if (pathname.endsWith('.ts')) return 'video/mp2t';
  if (upstreamType.includes('video/') || upstreamType.includes('audio/')) {
    return upstreamType;
  }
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

  if (!isAllowedMediaUrl(targetUrl)) {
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

    const isLikelyPlaylist =
      contentType.includes('mpegurl') || pathname.endsWith('.m3u8') || pathname.endsWith('.m3u');
    const isDashManifest =
      contentType.includes('application/dash+xml') || pathname.endsWith('.mpd');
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
      contentType.includes('video/mp2t') ||
      contentType.includes('video/mp4') ||
      contentType.includes('video/webm');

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
          'Content-Type': guessMediaContentType(pathname, contentType),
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
        'Content-Type': guessMediaContentType(pathname, contentType),
        'Cache-Control': 'public, max-age=3600',
      });
      copyRangeHeaders(upstream, resHeaders);
      return new NextResponse(passthrough, {
        status: upstream.status,
        headers: resHeaders,
      });
    }

    const resHeaders = new Headers({
      'Content-Type': guessMediaContentType(pathname, contentType),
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
