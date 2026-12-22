// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { ProjectsWorkspace } from '@postitza/frontend/components/research/projects.workspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Projects`,
  description: 'Organize research, ideas and scripts into projects.',
};

export default function ProjectsPage() {
  return <ProjectsWorkspace />;
}
