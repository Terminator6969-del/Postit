// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { ConnectLink } from '@postitza/frontend/components/launches/connect.link';

export const dynamic = 'force-dynamic';

// The person who opens a connect link may have no PostitZA account
export default async function Page(props: {
  params: Promise<{
    token: string;
  }>;
}) {
  const { token } = await props.params;
  return <ConnectLink token={token} />;
}
