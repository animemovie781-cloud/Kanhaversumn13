import {NextRequest, NextResponse} from 'next/server';
import {detectStreamFormat, sanitizeUrl} from '@/lib/mirrorbox-utils';

export const dynamic = 'force-dynamic';

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  // Block IPv4 private / loopback / link-local / metadata ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
}

export async function GET(req: NextRequest) {
  const {searchParams} = new URL(req.url);
  const rawUrl = sanitizeUrl(searchParams.get('url') || '');

  if (!rawUrl) {
    return NextResponse.json({error: 'Missing url'}, {status: 400});
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({error: 'Invalid url'}, {status: 400});
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return NextResponse.json({error: 'Unsupported protocol'}, {status: 400});
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return NextResponse.json({error: 'Blocked host'}, {status: 403});
  }

  // Fast extension-based short circuit when URL already declares media/manifest format
  const initialFormat = detectStreamFormat(rawUrl);
  if (initialFormat !== 'embed') {
    return NextResponse.json({
      finalUrl: rawUrl,
      format: initialFormat,
      isDirect: true,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    let res = await fetch(rawUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });

    if (res.status === 405 || res.status === 501) {
      res = await fetch(rawUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          Range: 'bytes=0-0',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });
    }

    clearTimeout(timer);

    const finalUrl = res.url || rawUrl;
    let finalHostBlocked = false;
    try {
      const finalParsed = new URL(finalUrl);
      finalHostBlocked = isPrivateOrBlockedHost(finalParsed.hostname);
    } catch {
      finalHostBlocked = true;
    }

    if (finalHostBlocked) {
      return NextResponse.json({error: 'Blocked redirect'}, {status: 403});
    }

    const contentType = res.headers.get('content-type') || '';
    const format = detectStreamFormat(finalUrl, contentType);

    return NextResponse.json({
      finalUrl,
      contentType,
      format,
      isDirect: format !== 'embed',
    });
  } catch {
    clearTimeout(timer);
    return NextResponse.json({
      finalUrl: rawUrl,
      format: initialFormat,
      isDirect: false,
    });
  }
}
