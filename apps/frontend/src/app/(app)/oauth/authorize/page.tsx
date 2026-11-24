// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { OAuthAuthorize } from '@postitza/frontend/components/oauth/authorize.component';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

// signed-out visitors get the page too (sign in, or use self-hosted)
export default async function OAuthAuthorizePage() {
  const get = (await cookies()).get('auth');
  return <OAuthAuthorize logged={!!get?.name} />;
}
