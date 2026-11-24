// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import dynamic from 'next/dynamic';

const RenderPreviewDate = dynamic(
  () =>
    import('@postitza/frontend/components/preview/render.preview.date').then(
      (mod) => mod.RenderPreviewDate
    ),
  { ssr: false }
);

export const RenderPreviewDateClient = ({ date }: { date: string }) => {
  return <RenderPreviewDate date={date} />;
};
