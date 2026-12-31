import React, {Suspense} from 'react';
import {DownloadView} from '@/components/download-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default function DownloadTVQueryPage() {
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <DownloadView forceTvMode />
    </Suspense>
  );
}
