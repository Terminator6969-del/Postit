// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { VideoStudio } from '@postitza/frontend/components/studio/video.studio';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Video Studio`,
  description: 'Trim, caption, style and send short videos to the calendar.',
};

export default function StudioPage() {
  return <VideoStudio />;
}
