// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'PostitZA - Agent',
  description: '',
};

export default async function Page() {
  return redirect('/agents/new');
}
