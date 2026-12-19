import type { Metadata } from 'next';
import { ClientApprovalView } from '@postitza/frontend/components/approval/client.approval.view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Content review — Postit',
  robots: { index: false, follow: false },
};

export default function ReviewPage() {
  return <ClientApprovalView />;
}
