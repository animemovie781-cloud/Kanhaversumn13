import React, {Suspense} from 'react';
import {TVPlayerView} from '@/components/tv-player-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default function TVQueryPage() {
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <TVPlayerView />
    </Suspense>
  );
}
