// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
export const dynamic = 'force-dynamic';
import { Login } from '@postitza/frontend/components/auth/login';
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'PostitZA' : 'PostitZA'} Login`,
  description: '',
};
export default async function Auth() {
  return <Login />;
}
