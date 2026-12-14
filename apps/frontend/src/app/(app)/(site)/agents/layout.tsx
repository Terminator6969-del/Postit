// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { Agent } from '@postitza/frontend/components/agents/agent';
export const metadata: Metadata = {
  title: 'Postit - Agent',
  description: 'agents',
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Agent>{children}</Agent>;
}
