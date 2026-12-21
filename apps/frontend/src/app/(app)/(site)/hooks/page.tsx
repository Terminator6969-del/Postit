// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { HooksLibrary } from '@postitza/frontend/components/research/hooks.library';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Hooks`,
  description: 'Generate hooks from your proven short-form formats.',
};

export default function HooksPage() {
  return <HooksLibrary />;
}
