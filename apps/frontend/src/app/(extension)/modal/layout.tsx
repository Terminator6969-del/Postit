// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { ReactNode } from 'react';
import { AppLayout } from '@postitza/frontend/components/launches/layout.standalone';
export default async function AppLayoutIn({
  children,
}: {
  children: ReactNode;
}) {
  return <AppLayout>{children}</AppLayout>;
}
