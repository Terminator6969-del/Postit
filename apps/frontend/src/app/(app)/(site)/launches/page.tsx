// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
export const dynamic = 'force-dynamic';
import { LaunchesComponent } from '@postitza/frontend/components/launches/launches.component';
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'PostitZA Calendar' : 'PostitZA Launches'}`,
  description: '',
};
export default async function Index() {
  return <LaunchesComponent />;
}
