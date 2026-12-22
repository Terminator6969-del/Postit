// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { VideoLibrary } from '@postitza/frontend/components/research/video.library';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Videos`,
  description: 'Filter outlier videos and save the formats worth making next.',
};

export default function VideosPage() {
  return <VideoLibrary instagramOnly />;
}
