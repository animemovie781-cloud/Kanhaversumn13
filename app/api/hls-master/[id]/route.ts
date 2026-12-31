import {NextRequest, NextResponse} from 'next/server';
import {getSyntheticPlaylist} from '@/lib/stream-extractor';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: {params: Promise<{id: string}>}
) {
  const {id} = await context.params;
  const playlist = getSyntheticPlaylist((id || '').trim());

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
