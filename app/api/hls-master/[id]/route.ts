import {NextRequest, NextResponse} from 'next/server';
import {
  decodeInlinePlaylist,
  getSyntheticPlaylist,
} from '@/lib/stream-extractor';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: {params: Promise<{id: string}>}
) {
  const {id} = await context.params;
  const cleanId = (id || '').trim();
  const playlist =
    cleanId === 'inline'
      ? decodeInlinePlaylist(req.nextUrl.searchParams.get('d'))
      : getSyntheticPlaylist(cleanId);

  if (!playlist) {
    return new NextResponse('Playlist expired or not found', {status: 404});
  }

  return new NextResponse(playlist, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
