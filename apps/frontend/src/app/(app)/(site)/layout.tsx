// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { LayoutComponent } from '@postitza/frontend/components/new-layout/layout.component';

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <LayoutComponent>{children}</LayoutComponent>;
}
