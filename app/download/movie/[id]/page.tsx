import React, {Suspense} from 'react';
import {DownloadView} from '@/components/download-view';
import {LoadingOverlay} from '@/components/loading-overlay';

export default async function DownloadMoviePage({
  params,
}: {
  params: Promise<{id: string}>;
}) {
  const {id} = await params;
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <DownloadView routeId={decodeURIComponent(id)} />
    </Suspense>
  );
}
