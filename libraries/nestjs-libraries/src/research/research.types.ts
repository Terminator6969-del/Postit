// Shared contract for the Postit Research / Outlier Lab feature.
// The numbers in ResearchEvidence are measured from YouTube. The written
// analysis fields are AI interpretation, clearly labelled as such in the UI.

export type ResearchMode = 'website' | 'niche';

export interface ResearchBrief {
  mode: ResearchMode;
  input: string;
  websiteUrl: string | null;
  siteTitle: string | null;
  brandName: string | null;
  niche: string;
  audience: string;
  offer: string;
  summary: string;
  searchQueries: ResearchQuery[];
}

export interface ResearchQuery {
  query: string;
  intent: string;
}

export interface ResearchEvidence {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  views: number;
  viewsLabel: string;
  likes: number | null;
  comments: number | null;
  /** (likes + comments) / views as a percentage; like-only when comments are unavailable. */
  engagementRate: number | null;
  engagementBasis: 'likes_comments' | 'likes' | null;
  lengthSeconds: number | null;
  ageLabel: string;
  ageDays: number | null;
  channelId: string;
  channelTitle: string;
  channelUrl: string;
  /** Median views of the channel's recent uploads from its public RSS feed. */
  channelBaselineViews: number | null;
  channelSampleSize: number;
  outlierMultiple: number | null;
  isOutlier: boolean;
  description: string | null;
}

export interface ResearchNiche {
  id: string;
  name: string;
  audience: string;
  opportunity: string;
  evidenceVideoIds: string[];
}

export interface ResearchFormat {
  id: string;
  name: string;
  oneLiner: string;
  hookFormula: string;
  whyItWorks: string;
  structure: string[];
  evidenceVideoIds: string[];
}

export interface ResearchOutlier extends ResearchEvidence {
  formatName: string;
  /** A reusable opening written for this specific business. */
  hook: string;
  whyItWorks: string;
  angle: string;
  scriptBeats: string[];
}

export interface ResearchEvidenceStats {
  source: 'youtube_shorts';
  scanned: number;
  analyzed: number;
  channels: number;
  outliers: number;
  queryCount: number;
  generatedAt: string;
  methodNote: string;
}

export interface ResearchReport {
  version: 1;
  brief: ResearchBrief;
  executiveSummary: string;
  evidence: ResearchEvidenceStats;
  provenNiches: ResearchNiche[];
  provenFormats: ResearchFormat[];
  outliers: ResearchOutlier[];
  disclaimer: string;
}

export interface ResearchScriptBeat {
  label: string;
  seconds: string;
  voiceover: string;
  onScreenText: string;
}

export interface ResearchScript {
  title: string;
  formatName: string;
  targetDurationSeconds: number;
  hook: string;
  beats: ResearchScriptBeat[];
  cta: string;
  caption: string;
  hashtags: string[];
  productionNotes: string;
}

export interface SavedResearchScript {
  id: string;
  researchId: string;
  outlierId: string;
  title: string;
  script: ResearchScript;
  createdAt: string;
}

export interface ReelAnalysis {
  version: 1;
  summary: string;
  topic: string;
  ideaSeed: string;
  uniqueAngle: string;
  whyItWorks: string;
  spokenHook: string | null;
  textHook: string | null;
  hookFormula: string;
  storytellingFormat: string;
  storyBeats: string[];
  visualLayout: string[];
  alternateAngles: string[];
  analysisMode: 'caption_and_metrics' | 'with_transcript';
  limitations: string;
  generatedAt: string;
}

export interface SavedVideoScript {
  videoId: string;
  title: string;
  script: ResearchScript;
  createdAt: string;
  video: {
    id: string;
    title: string;
    thumbnail: string;
    creatorName: string;
    url: string;
    views: number;
    outlierMultiple: number | null;
  };
}

export interface ResearchRunSummary {
  id: string;
  mode: string;
  input: string;
  websiteUrl: string | null;
  siteTitle: string | null;
  niche: string;
  createdAt: string;
  report: ResearchReport;
  scripts?: SavedResearchScript[];
}

export type VideoLibrarySort = 'outlier' | 'views' | 'engagement' | 'newest' | 'oldest';

export interface VideoLibraryFilters {
  q: string;
  platform: string;
  channels: string[];
  minOutlier: number | null;
  maxOutlier: number | null;
  minViews: number | null;
  maxViews: number | null;
  minEngagement: number | null;
  maxEngagement: number | null;
  months: number | null;
  vault: boolean;
  analyzed: boolean | null;
  sort: VideoLibrarySort;
  limit: number;
}

export interface ResearchVideoRecord {
  id: string;
  researchId: string | null;
  platform: string;
  externalId: string;
  url: string;
  thumbnail: string;
  title: string;
  creatorId: string;
  creatorName: string;
  creatorUrl: string;
  views: number;
  likes: number | null;
  comments: number | null;
  engagementRate: number | null;
  lengthSeconds: number | null;
  ageDays: number | null;
  outlierMultiple: number | null;
  isOutlier: boolean;
  formatName: string | null;
  whyItWorks: string | null;
  angle: string | null;
  hook: string | null;
  scriptBeats: string[] | null;
  description: string | null;
  transcript?: string | null;
  analysis?: ReelAnalysis | null;
  analyzedAt?: string | null;
  script?: ResearchScript | null;
  scriptGeneratedAt?: string | null;
  inVault: boolean;
  createdAt: string;
}

export interface VideoFilterPreset {
  id: string;
  name: string;
  filters: Partial<VideoLibraryFilters>;
  createdAt: string;
}

export interface VideoLibraryResponse {
  videos: ResearchVideoRecord[];
  total: number;
  facets: {
    channels: { id: string; name: string; count: number }[];
    platforms: { id: string; name: string; count: number }[];
  };
}

export interface ChannelTopVideo {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  views: number;
  outlierMultiple: number | null;
  hook: string | null;
  formatName: string | null;
}

export interface ChannelSummary {
  id: string;
  name: string;
  url: string;
  platform: string;
  videoCount: number;
  outlierCount: number;
  totalViews: number;
  bestOutlierMultiple: number | null;
  averageEngagement: number | null;
  topVideo: ChannelTopVideo | null;
  isTracked: boolean;
  region: string | null;
}

export interface ChannelDiscoveryResponse {
  channels: ChannelSummary[];
  total: number;
  trackedCount: number;
}

export interface ProvenHook {
  id: string;
  text: string;
  title: string;
  creatorName: string;
  platform: string;
  url: string;
  thumbnail: string;
  views: number;
  outlierMultiple: number | null;
  engagementRate: number | null;
  formatName: string | null;
  whyItWorks: string | null;
  angle: string | null;
}

export interface HookTemplate {
  id: string;
  name: string;
  formula: string;
  whyItWorks: string;
  evidenceCount: number;
  totalViews: number;
  bestMultiple: number | null;
  sourceRunId: string;
}

export interface HooksResponse {
  hooks: ProvenHook[];
  templates: HookTemplate[];
  context: {
    brandName: string | null;
    niche: string | null;
    audience: string | null;
    offer: string | null;
  } | null;
}

export interface GeneratedHook {
  text: string;
  style: string;
  sourceFormat: string;
  whyItWorks: string;
}
