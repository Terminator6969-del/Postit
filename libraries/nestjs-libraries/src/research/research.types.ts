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

export interface ResearchRunSummary {
  id: string;
  mode: string;
  input: string;
  websiteUrl: string | null;
  siteTitle: string | null;
  niche: string;
  createdAt: string;
  report: ResearchReport;
}
