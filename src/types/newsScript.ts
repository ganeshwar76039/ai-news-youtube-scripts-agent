export type NewsTopic = 'All' | 'Models' | 'Hardware' | 'Policy' | 'Tools';

export type FeedMode = 'sample' | 'news-api' | 'live-search';

export interface RelatedSource {
  label: string;
  url: string;
}

export interface NewsStory {
  id: string;
  headline: string;
  publisher: string;
  publishedAt: string;
  sourceUrl: string;
  summary: string;
  topic: Exclude<NewsTopic, 'All'>;
  keyFacts: string[];
  isSample: boolean;
  sampleNote?: string;
  relatedSources?: RelatedSource[];
}

export interface NewsFeedResponse {
  stories: NewsStory[];
  feedMode: FeedMode;
  isSampleFeed: boolean;
  newsApiConfigured: boolean;
  geminiConfigured: boolean;
  fetchedAt: string;
  notice?: string;
}

export type VideoLength = 'short' | 'brief' | 'standard' | 'deep';
export type TargetAudience = 'general' | 'developers' | 'executives' | 'beginners';
export type ScriptTone = 'analytical' | 'conversational' | 'investigative' | 'documentary';
export type ScriptLanguage =
  | 'English'
  | 'Spanish'
  | 'French'
  | 'German'
  | 'Portuguese'
  | 'Japanese'
  | 'Hindi';

export interface ScriptConfig {
  length: VideoLength;
  audience: TargetAudience;
  tone: ScriptTone;
  language: ScriptLanguage;
}

export type VerificationStatus = 'verified' | 'needs_review' | 'editorial';

export interface SourceCitation {
  label: string;
  url: string;
}

export interface ScriptBeat {
  id: string;
  text: string;
  verificationStatus: VerificationStatus;
  reviewNote: string;
  sources: SourceCitation[];
}

export type ScriptSectionId = 'hook' | 'what_happened' | 'why_it_matters' | 'closing';

export interface ScriptSection {
  id: ScriptSectionId;
  title: string;
  timingCue: string;
  deliveryNote: string;
  beats: ScriptBeat[];
}

export interface ThumbnailConcept {
  id: string;
  headlineText: string;
  visualDirection: string;
}

export interface ScriptDraft {
  storyId: string;
  selectedTitle: string;
  suggestedTitles: string[];
  selectedThumbnailId: string;
  thumbnailConcepts: ThumbnailConcept[];
  estimatedDuration: string;
  sections: ScriptSection[];
  viewerQuestion: string;
  verificationChecklist: string[];
  generatedAt: string;
  config: ScriptConfig;
  isBasedOnSample: boolean;
}

export const VIDEO_LENGTH_OPTIONS: { value: VideoLength; label: string; detail: string }[] = [
  { value: 'short', label: '60s Short', detail: '~140 words' },
  { value: 'brief', label: '3 min Brief', detail: '~420 words' },
  { value: 'standard', label: '8 min Deep Dive', detail: '~1,100 words' },
  { value: 'deep', label: '15 min Analysis', detail: '~1,900 words' },
];

export const AUDIENCE_OPTIONS: { value: TargetAudience; label: string }[] = [
  { value: 'general', label: 'General Tech Viewers' },
  { value: 'developers', label: 'Developers & Engineers' },
  { value: 'executives', label: 'Founders & Decision Makers' },
  { value: 'beginners', label: 'Curious Beginners' },
];

export const TONE_OPTIONS: { value: ScriptTone; label: string }[] = [
  { value: 'analytical', label: 'Clear & Analytical' },
  { value: 'conversational', label: 'Energetic & Conversational' },
  { value: 'investigative', label: 'Critical & Investigative' },
  { value: 'documentary', label: 'Documentary & Measured' },
];

export const LANGUAGE_OPTIONS: ScriptLanguage[] = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Japanese',
  'Hindi',
];

export const NEWS_TOPICS: NewsTopic[] = ['All', 'Models', 'Hardware', 'Policy', 'Tools'];
