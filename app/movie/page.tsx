import React, {Suspense} from 'react';
import {MoviePlayerView} from '@/components/movie-player-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default function MovieQueryPage() {
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <MoviePlayerView />
    </Suspense>
  );
}
