// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { PlatformAnalytics } from '@postitza/frontend/components/platform-analytics/platform.analytics';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'PostitZA' : 'PostitZA'} Analytics`,
  description: '',
};
export default async function Index() {
  return <PlatformAnalytics />;
}
