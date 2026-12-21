// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { ChannelsLibrary } from '@postitza/frontend/components/research/channels.library';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Channels`,
  description: 'Discover and track the successful channels in your niche.',
};

export default function ChannelsPage() {
  return <ChannelsLibrary />;
}
