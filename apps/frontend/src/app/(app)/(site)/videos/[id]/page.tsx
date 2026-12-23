import { Metadata } from 'next';
import { VideoAnalysis } from '@postitza/frontend/components/research/video.analysis';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Postit Reel Analysis',
  description: 'Turn a high-performing Reel into an idea, hook and script.',
};

export default function VideoAnalysisPage() {
  return <VideoAnalysis />;
}
