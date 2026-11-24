// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { Activate } from '@postitza/frontend/components/auth/activate';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${
    isGeneralServerSide() ? 'PostitZA' : 'PostitZA'
  } - Activate your account`,
  description: '',
};
export default async function Auth() {
  return <Activate />;
}
