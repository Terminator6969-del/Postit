// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function ResearchPage() {
  redirect('/videos');
}
