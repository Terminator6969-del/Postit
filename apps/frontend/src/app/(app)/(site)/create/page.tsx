// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { CreateWorkspace } from '@postitza/frontend/components/research/create.workspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Create`,
  description: 'Draft scripts from proven hooks, formats and outliers.',
};

export default function CreatePage() {
  return <CreateWorkspace />;
}
