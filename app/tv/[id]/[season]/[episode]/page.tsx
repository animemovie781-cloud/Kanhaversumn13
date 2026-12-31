import React, {Suspense} from 'react';
import {TVPlayerView} from '@/components/tv-player-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default async function TVEmbedPage({
  params,
}: {
  params: Promise<{id: string; season: string; episode: string}>;
}) {
  const {id, season, episode} = await params;
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <TVPlayerView
        routeId={decodeURIComponent(id)}
        routeSeason={season}
        routeEpisode={episode}
      />
    </Suspense>
  );
}
