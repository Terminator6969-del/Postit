// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { Agent } from '@postitza/frontend/components/agents/agent';
import { AgentChat } from '@postitza/frontend/components/agents/agent.chat';
export const metadata: Metadata = {
  title: 'Postit - Agent',
  description: '',
};
export default async function Page() {
  return (
    <AgentChat />
  );
}
