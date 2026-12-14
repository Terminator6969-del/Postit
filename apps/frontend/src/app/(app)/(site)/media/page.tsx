// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { MediaLayoutComponent } from '@postitza/frontend/components/new-layout/layout.media.component';
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Media`,
  description: '',
};

export default async function Page() {
  return <MediaLayoutComponent />
}
