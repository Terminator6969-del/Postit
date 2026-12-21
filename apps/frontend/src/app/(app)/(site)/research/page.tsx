// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Metadata } from 'next';
import { isGeneralServerSide } from '@postitza/helpers/utils/is.general.server.side';
import { ResearchLab } from '@postitza/frontend/components/research/research.lab';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postit' : 'Postit'} Research`,
  description: 'Find proven short-form formats and outliers for your niche.',
};

export default function ResearchPage() {
  return <ResearchLab />;
}
