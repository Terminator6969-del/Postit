// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { VideoLibrary } from '@postitza/frontend/components/research/video.library';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Library`,
  description: 'The viral reels you saved to study, copy and reuse.',
};

export default function LibraryPage() {
  return <VideoLibrary libraryOnly instagramOnly />;
}
