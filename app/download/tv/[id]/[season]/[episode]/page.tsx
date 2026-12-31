import React, {Suspense} from 'react';
import {DownloadView} from '@/components/download-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default async function DownloadTVEpisodePage({
  params,
}: {
  params: Promise<{id: string; season: string; episode: string}>;
}) {
  const {id, season, episode} = await params;
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <DownloadView
        routeId={decodeURIComponent(id)}
        routeSeason={season}
        routeEpisode={episode}
        forceTvMode
      />
    </Suspense>
  );
}
