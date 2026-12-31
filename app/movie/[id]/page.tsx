import React, {Suspense} from 'react';
import {MoviePlayerView} from '@/components/movie-player-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default async function MovieEmbedPage({
  params,
}: {
  params: Promise<{id: string}>;
}) {
  const {id} = await params;
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <MoviePlayerView routeId={decodeURIComponent(id)} />
    </Suspense>
  );
}
