// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
export const dynamic = 'force-dynamic';
import { DashboardComponent } from '@postitza/frontend/components/dashboard/dashboard.component';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Postit Home',
  description: '',
};

export default async function Index() {
  return <DashboardComponent />;
}
