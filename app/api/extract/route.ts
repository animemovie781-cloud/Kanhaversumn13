import {NextRequest, NextResponse} from 'next/server';
import {
  extractDirectStreams,
  type ExtractorInputServer,
} from '@/lib/stream-extractor';
import {sanitizeUrl} from '@/lib/mirrorbox-utils';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const rawServers: unknown[] = Array.isArray(body?.servers) ? body.servers : [];

    if (rawServers.length === 0) {
      return NextResponse.json({
        success: true,
        sources: [],
        count: 0,
      });
    }

    const servers: ExtractorInputServer[] = rawServers
      .slice(0, 25)
      .filter((s: unknown): s is Record<string, unknown> => !!s && typeof s === 'object')
      .map((s: Record<string, unknown>) => ({
        server: typeof s.server === 'string' ? s.server : undefined,
        name: typeof s.name === 'string' ? s.name : undefined,
        link: typeof s.link === 'string' ? sanitizeUrl(s.link) : undefined,
        url: typeof s.url === 'string' ? sanitizeUrl(s.url) : undefined,
        language: typeof s.language === 'string' ? s.language : undefined,
        source: typeof s.source === 'string' ? s.source : undefined,
      }));

    const sources = await extractDirectStreams(servers);
    return NextResponse.json({
      success: true,
      sources,
      count: sources.length,
    });
  } catch {
    return NextResponse.json(
      {success: false, error: 'Failed to extract streams', sources: []},
      {status: 500}
    );
  }
}

export async function GET(req: NextRequest) {
  const {searchParams} = new URL(req.url);
  const targetUrl = sanitizeUrl(searchParams.get('url') || '');
  const label = (searchParams.get('name') || searchParams.get('server') || '').trim();

  if (!targetUrl) {
    return NextResponse.json(
      {success: false, error: 'Missing url parameter', sources: []},
      {status: 400}
    );
  }

  try {
    const sources = await extractDirectStreams([
      {url: targetUrl, server: label || undefined},
    ]);
    return NextResponse.json({
      success: true,
      sources,
      count: sources.length,
    });
  } catch {
    return NextResponse.json(
      {success: false, error: 'Failed to extract stream', sources: []},
      {status: 500}
    );
  }
}
