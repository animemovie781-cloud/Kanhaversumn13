import {NextRequest, NextResponse} from 'next/server';
import {
  extractDirectStreamsDetailed,
  type ExtractorInputServer,
} from '@/lib/stream-extractor';
import {sanitizeUrl} from '@/lib/mirrorbox-utils';

export const dynamic = 'force-dynamic';

function buildBlakiteCandidateUrl(media: unknown): ExtractorInputServer | null {
  if (!media || typeof media !== 'object') return null;
  const m = media as Record<string, unknown>;
  const type = m.type === 'movie' || m.type === 'tv' ? m.type : null;
  const rawId =
    typeof m.tmdbId === 'number'
      ? String(Math.floor(m.tmdbId))
      : typeof m.tmdbId === 'string'
        ? m.tmdbId.trim()
        : '';
  if (!type || !/^\d{1,12}$/.test(rawId)) return null;

  if (type === 'movie') {
    return {
      server: 'MultiQ (Blakite)',
      link: `https://blakiteapi.xyz/embed/${rawId}`,
      language: 'Multi',
      source: 'Blakite',
    };
  }

  const season = Number(m.season);
  const episode = Number(m.episode);
  if (
    !Number.isInteger(season) ||
    season < 1 ||
    season > 100 ||
    !Number.isInteger(episode) ||
    episode < 1 ||
    episode > 5000
  ) {
    return null;
  }
  return {
    server: 'MultiQ (Blakite)',
    link: `https://blakiteapi.xyz/embed/${rawId}/${season}-${episode}`,
    language: 'Multi',
    source: 'Blakite',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const rawServers: unknown[] = Array.isArray(body?.servers)
      ? body.servers
      : [];

    const servers: ExtractorInputServer[] = rawServers
      .slice(0, 39)
      .filter(
        (s: unknown): s is Record<string, unknown> =>
          !!s && typeof s === 'object'
      )
      .map((s: Record<string, unknown>) => ({
        server: typeof s.server === 'string' ? s.server : undefined,
        name: typeof s.name === 'string' ? s.name : undefined,
        link: typeof s.link === 'string' ? sanitizeUrl(s.link) : undefined,
        url: typeof s.url === 'string' ? sanitizeUrl(s.url) : undefined,
        language: typeof s.language === 'string' ? s.language : undefined,
        source: typeof s.source === 'string' ? s.source : undefined,
      }));

    const blakiteCandidate = buildBlakiteCandidateUrl(body?.media);
    if (blakiteCandidate?.link) {
      const alreadyHasBlakite = servers.some((s) =>
        `${s.link || ''} ${s.url || ''}`.toLowerCase().includes('blakiteapi.xyz')
      );
      if (!alreadyHasBlakite) {
        servers.push(blakiteCandidate);
      }
    }

    if (servers.length === 0) {
      return NextResponse.json({
        success: true,
        sources: [],
        results: [],
        stats: {
          total: 0,
          extracted: 0,
          direct: 0,
          fallback: 0,
          byFormat: {hls: 0, dash: 0, mp4: 0, webm: 0, mkv: 0},
        },
        count: 0,
      });
    }

    const {sources, results, stats} =
      await extractDirectStreamsDetailed(servers);
    return NextResponse.json({
      success: true,
      sources,
      results,
      stats,
      count: sources.length,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to extract streams',
        sources: [],
        results: [],
      },
      {status: 500}
    );
  }
}

export async function GET(req: NextRequest) {
  const {searchParams} = new URL(req.url);
  const targetUrl = sanitizeUrl(searchParams.get('url') || '');
  const label = (
    searchParams.get('name') ||
    searchParams.get('server') ||
    ''
  ).trim();

  if (!targetUrl) {
    return NextResponse.json(
      {
        success: false,
        error: 'Missing url parameter',
        sources: [],
        results: [],
      },
      {status: 400}
    );
  }

  try {
    const {sources, results, stats} = await extractDirectStreamsDetailed([
      {url: targetUrl, server: label || undefined},
    ]);
    return NextResponse.json({
      success: true,
      sources,
      results,
      stats,
      count: sources.length,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to extract stream',
        sources: [],
        results: [],
      },
      {status: 500}
    );
  }
}
