import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { SAMPLE_STORIES } from './server/sampleStories.ts';
import {
  fetchLiveOnlineWebNews,
  isNearDuplicateStory,
  isSpamOrLowQualityStory,
} from './server/liveWebNews.ts';
import type {
  FeedMode,
  NewsStory,
  NewsTopic,
  ScriptBeat,
  ScriptConfig,
  ScriptDraft,
  ScriptLanguage,
  ScriptSection,
  ScriptSectionId,
  ScriptTone,
  SourceCitation,
  TargetAudience,
  ThumbnailConcept,
  VerificationStatus,
  VideoLength,
} from './src/types/newsScript.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';

const ALLOWED_LENGTHS: ReadonlySet<VideoLength> = new Set(['short', 'brief', 'standard', 'deep']);
const ALLOWED_AUDIENCES: ReadonlySet<TargetAudience> = new Set([
  'general',
  'developers',
  'executives',
  'beginners',
]);
const ALLOWED_TONES: ReadonlySet<ScriptTone> = new Set([
  'analytical',
  'conversational',
  'investigative',
  'documentary',
]);
const ALLOWED_LANGUAGES: ReadonlySet<ScriptLanguage> = new Set([
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Japanese',
  'Hindi',
]);

const LENGTH_GUIDANCE: Record<VideoLength, { label: string; wordRange: string; duration: string }> = {
  short: { label: '60-second YouTube Short', wordRange: '125–155 words', duration: '~60s' },
  brief: { label: '3-minute News Brief', wordRange: '380–460 words', duration: '~3m 00s' },
  standard: { label: '8-minute Deep Dive', wordRange: '900–1,150 words', duration: '~7m 30s' },
  deep: { label: '15-minute Full Analysis', wordRange: '1,600–1,950 words', duration: '~13m 30s' },
};

const AUDIENCE_GUIDANCE: Record<TargetAudience, string> = {
  general: 'General tech-curious YouTube viewers who follow major AI shifts without needing deep math.',
  developers: 'Software engineers and AI builders who want concrete technical implications and workflow impact.',
  executives: 'Founders, product leaders, and decision makers focused on strategy, governance, and market impact.',
  beginners: 'Newcomers to AI who appreciate plain-language analogies and zero unexplained jargon.',
};

const TONE_GUIDANCE: Record<ScriptTone, string> = {
  analytical: 'Clear, structured, evidence-first analysis with calm authority.',
  conversational: 'Energetic, approachable, spoken YouTube pacing while staying strictly factual.',
  investigative: 'Critical, questioning, pointing out caveats, trade-offs, and unanswered questions.',
  documentary: 'Measured, reflective, narrative pacing with strong contextual framing.',
};

function sanitizeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function inferTopic(text: string): Exclude<NewsTopic, 'All'> {
  const lower = text.toLowerCase();
  if (
    /\b(chip|gpu|npu|tpu|nvidia|amd|intel|silicon|hardware|edge|device|datacenter|data center|server|compute)\b/.test(
      lower
    )
  ) {
    return 'Hardware';
  }
  if (
    /\b(policy|regulation|act|law|copyright|governance|nist|congress|senate|eu|safety|compliance|antitrust)\b/.test(
      lower
    )
  ) {
    return 'Policy';
  }
  if (
    /\b(tool|sdk|protocol|agent|framework|ide|coding|workflow|api|open source|github|c2pa|browser|app)\b/.test(
      lower
    )
  ) {
    return 'Tools';
  }
  return 'Models';
}

function normalizeTopic(raw: unknown, fallbackText: string): Exclude<NewsTopic, 'All'> {
  if (raw === 'Models' || raw === 'Hardware' || raw === 'Policy' || raw === 'Tools') {
    return raw;
  }
  return inferTopic(fallbackText);
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const isRetryable =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        status === undefined;
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function extractJsonBlock(rawText: string): string {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBracket = rawText.indexOf('[');
  const lastBracket = rawText.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    return rawText.slice(firstBracket, lastBracket + 1);
  }
  const firstBrace = rawText.indexOf('{');
  const lastBrace = rawText.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return rawText.slice(firstBrace, lastBrace + 1);
  }
  return rawText.trim();
}

interface NewsApiArticle {
  title?: string;
  description?: string;
  url?: string;
  publishedAt?: string;
  source?: { name?: string };
}

async function fetchFromNewsApi(customQuery?: string): Promise<NewsStory[]> {
  const apiKey = process.env.NEWS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('NEWS_API_KEY is not configured.');
  }

  const cleanQuery = customQuery?.trim().slice(0, 120) || '';
  const endpoint = new URL('https://newsapi.org/v2/everything');
  endpoint.searchParams.set(
    'q',
    cleanQuery
      ? `(${cleanQuery}) AND ("AI" OR "artificial intelligence" OR "technology")`
      : '("artificial intelligence" OR "AI model" OR "generative AI" OR "AI chip" OR "AI regulation")'
  );
  endpoint.searchParams.set('language', 'en');
  endpoint.searchParams.set('sortBy', 'publishedAt');
  endpoint.searchParams.set('pageSize', '12');

  const response = await fetch(endpoint.toString(), {
    headers: {
      'X-Api-Key': apiKey,
      'User-Agent': 'ai-news-youtube-script-agent/1.0',
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const errorPayload = await response.text().catch(() => '');
    throw new Error(`News API request failed (${response.status}): ${errorPayload.slice(0, 180)}`);
  }

  const data = (await response.json()) as { articles?: NewsApiArticle[] };
  const articles = Array.isArray(data.articles) ? data.articles : [];

  const stories: NewsStory[] = [];
  const seenUrls = new Set<string>();

  for (let i = 0; i < articles.length; i++) {
    const item = articles[i];
    const safeUrl = sanitizeHttpUrl(item.url);
    const headline = typeof item.title === 'string' ? item.title.trim() : '';
    const summary = typeof item.description === 'string' ? item.description.trim() : '';
    const publisher = typeof item.source?.name === 'string' ? item.source.name.trim() : 'News Source';

    if (!safeUrl || !headline || headline === '[Removed]' || !summary || summary === '[Removed]') {
      continue;
    }
    if (seenUrls.has(safeUrl)) continue;
    if (isSpamOrLowQualityStory(headline, summary, publisher, safeUrl, !cleanQuery)) {
      continue;
    }
    seenUrls.add(safeUrl);

    const candidate: NewsStory = {
      id: `newsapi-${i}-${Buffer.from(safeUrl).toString('base64').slice(0, 10)}`,
      headline,
      publisher,
      publishedAt:
        typeof item.publishedAt === 'string' && item.publishedAt
          ? item.publishedAt.slice(0, 10)
          : new Date().toISOString().slice(0, 10),
      sourceUrl: safeUrl,
      summary,
      topic: inferTopic(`${headline} ${summary}`),
      keyFacts: [summary],
      isSample: false,
    };

    if (stories.some((existing) => isNearDuplicateStory(existing, candidate))) {
      continue;
    }
    stories.push(candidate);

    if (stories.length >= 8) break;
  }

  return stories;
}

interface RawGroundedStory {
  headline?: string;
  publisher?: string;
  publishedAt?: string;
  summary?: string;
  topic?: string;
  keyFacts?: string[];
  sourceUrl?: string;
  sourceTitle?: string;
}

async function fetchFromLiveWebSearch(customQuery?: string): Promise<NewsStory[]> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'Live web search requires GEMINI_API_KEY in Settings > Secrets. You can still browse clearly labeled sample stories.'
    );
  }

  const cleanQuery = customQuery?.trim().slice(0, 120) || '';
  const topicFocus = cleanQuery
    ? `specifically about "${cleanQuery}" within artificial intelligence and technology`
    : 'covering recent artificial intelligence and technology developments (models, chips/hardware, tools, or policy)';

  const prompt = `Search the live web for 6 recent, verified news stories ${topicFocus}.
Return ONLY a JSON array of objects with these exact fields:
- "headline": string (accurate headline from the reporting)
- "publisher": string (real publication or organization name)
- "publishedAt": string (exact YYYY-MM-DD date reported on the source page, or "Recent" if no exact date is shown — never invent a date)
- "summary": string (2-3 factual sentences summarizing what happened without speculation)
- "topic": one of "Models", "Hardware", "Policy", "Tools"
- "keyFacts": array of 2-4 concise factual statements directly reported by the source
- "sourceUrl": string (exact URL from the search results)
- "sourceTitle": string (title of the web page from search results)

Strict accuracy rules:
- Only include stories directly found in Google Search results.
- Never invent stories, quotes, dates, or URLs.
- Output valid JSON array only.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    })
  );

  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const verifiedChunks: { uri: string; title: string }[] = [];

  for (const chunk of groundingChunks) {
    const uri = sanitizeHttpUrl(chunk.web?.uri);
    const title = typeof chunk.web?.title === 'string' ? chunk.web.title.trim() : '';
    if (uri) {
      verifiedChunks.push({ uri, title });
    }
  }

  if (verifiedChunks.length === 0) {
    throw new Error('Live web search returned no verifiable source links. Please try again or use Sample Stories.');
  }

  const rawText = response.text ?? '';
  let parsed: RawGroundedStory[] = [];
  try {
    const jsonStr = extractJsonBlock(rawText);
    const maybeArray = JSON.parse(jsonStr);
    if (Array.isArray(maybeArray)) {
      parsed = maybeArray as RawGroundedStory[];
    }
  } catch {
    throw new Error('Could not parse structured stories from live web search results. Please retry.');
  }

  const stories: NewsStory[] = [];
  const usedChunkIndices = new Set<number>();

  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    const headline = typeof item.headline === 'string' ? item.headline.trim() : '';
    const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
    const publisher = typeof item.publisher === 'string' ? item.publisher.trim() : '';

    if (!headline || !summary) continue;

    // Strictly verify source URL against actual Google Search groundingChunks
    const candidateUrl = sanitizeHttpUrl(item.sourceUrl);
    let matchedIndex = -1;

    if (candidateUrl) {
      matchedIndex = verifiedChunks.findIndex((c) => c.uri === candidateUrl);
    }

    if (matchedIndex === -1) {
      const matchTokens = `${headline} ${publisher} ${item.sourceTitle ?? ''}`
        .toLowerCase()
        .split(/\W+/)
        .filter((t) => t.length > 3);

      let bestScore = 0;
      for (let idx = 0; idx < verifiedChunks.length; idx++) {
        const chunkText = `${verifiedChunks[idx].title} ${verifiedChunks[idx].uri}`.toLowerCase();
        let score = 0;
        for (const token of matchTokens) {
          if (chunkText.includes(token)) score++;
        }
        if (usedChunkIndices.has(idx)) score -= 0.5;
        if (score > bestScore) {
          bestScore = score;
          matchedIndex = idx;
        }
      }
    }

    // Fallback to next unused grounded chunk only if we have a real chunk from the search
    if (matchedIndex === -1) {
      matchedIndex = verifiedChunks.findIndex((_, idx) => !usedChunkIndices.has(idx));
    }

    if (matchedIndex === -1) continue;
    usedChunkIndices.add(matchedIndex);

    const verifiedChunk = verifiedChunks[matchedIndex];
    const cleanFacts = Array.isArray(item.keyFacts)
      ? item.keyFacts
          .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
          .map((f) => f.trim())
          .slice(0, 5)
      : [summary];

    stories.push({
      id: `live-${i}-${Date.now()}`,
      headline,
      publisher: publisher || verifiedChunk.title || 'Verified Web Source',
      publishedAt:
        typeof item.publishedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.publishedAt.trim())
          ? item.publishedAt.trim().slice(0, 10)
          : 'Recent',
      sourceUrl: verifiedChunk.uri,
      summary,
      topic: normalizeTopic(item.topic, `${headline} ${summary}`),
      keyFacts: cleanFacts.length > 0 ? cleanFacts : [summary],
      isSample: false,
    });

    if (stories.length >= 6) break;
  }

  if (stories.length === 0) {
    throw new Error('No verifiable stories could be grounded from live search. Please retry or view Sample Stories.');
  }

  return stories;
}

interface GenerateScriptRequestBody {
  story?: Partial<NewsStory>;
  config?: Partial<ScriptConfig>;
}

function validateGeneratePayload(
  body: GenerateScriptRequestBody
): { ok: true; story: NewsStory; config: ScriptConfig } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid JSON request payload.' };
  }

  const rawStory = body.story;
  const rawConfig = body.config;

  if (!rawStory || typeof rawStory !== 'object') {
    return { ok: false, error: 'A selected story is required.' };
  }

  const headline = typeof rawStory.headline === 'string' ? rawStory.headline.trim() : '';
  const publisher = typeof rawStory.publisher === 'string' ? rawStory.publisher.trim() : '';
  const publishedAt = typeof rawStory.publishedAt === 'string' ? rawStory.publishedAt.trim() : '';
  const summary = typeof rawStory.summary === 'string' ? rawStory.summary.trim() : '';
  const sourceUrl = sanitizeHttpUrl(rawStory.sourceUrl);

  if (!headline || headline.length > 320) {
    return { ok: false, error: 'Story headline is missing or too long.' };
  }
  if (!publisher || publisher.length > 140) {
    return { ok: false, error: 'Story publisher is missing or too long.' };
  }
  if (!summary || summary.length > 2500) {
    return { ok: false, error: 'Story summary is missing or too long.' };
  }
  if (!sourceUrl) {
    return { ok: false, error: 'Story must include a valid http or https source link.' };
  }

  const length = rawConfig?.length as VideoLength;
  const audience = rawConfig?.audience as TargetAudience;
  const tone = rawConfig?.tone as ScriptTone;
  const language = rawConfig?.language as ScriptLanguage;

  if (!ALLOWED_LENGTHS.has(length)) {
    return { ok: false, error: 'Invalid video length selected.' };
  }
  if (!ALLOWED_AUDIENCES.has(audience)) {
    return { ok: false, error: 'Invalid audience selected.' };
  }
  if (!ALLOWED_TONES.has(tone)) {
    return { ok: false, error: 'Invalid tone selected.' };
  }
  if (!ALLOWED_LANGUAGES.has(language)) {
    return { ok: false, error: 'Invalid language selected.' };
  }

  const keyFacts = Array.isArray(rawStory.keyFacts)
    ? rawStory.keyFacts
        .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        .map((f) => f.trim().slice(0, 400))
        .slice(0, 8)
    : [];

  const relatedSources = Array.isArray(rawStory.relatedSources)
    ? rawStory.relatedSources
        .map((s) => {
          const validUrl = sanitizeHttpUrl(s?.url);
          const label = typeof s?.label === 'string' ? s.label.trim().slice(0, 120) : '';
          return validUrl && label ? { label, url: validUrl } : null;
        })
        .filter((s): s is SourceCitation => s !== null)
        .slice(0, 5)
    : undefined;

  return {
    ok: true,
    story: {
      id: typeof rawStory.id === 'string' ? rawStory.id.slice(0, 100) : 'selected-story',
      headline,
      publisher,
      publishedAt: publishedAt.slice(0, 40) || 'Date not specified',
      sourceUrl,
      summary,
      topic: normalizeTopic(rawStory.topic, `${headline} ${summary}`),
      keyFacts: keyFacts.length > 0 ? keyFacts : [summary],
      isSample: Boolean(rawStory.isSample),
      sampleNote: typeof rawStory.sampleNote === 'string' ? rawStory.sampleNote.slice(0, 260) : undefined,
      relatedSources,
    },
    config: { length, audience, tone, language },
  };
}

function buildVerifiedDraft(
  rawJson: Record<string, unknown>,
  story: NewsStory,
  config: ScriptConfig
): ScriptDraft {
  const allowedUrls = new Map<string, string>();
  allowedUrls.set(story.sourceUrl, `${story.publisher} — Primary Source`);
  if (story.relatedSources) {
    for (const src of story.relatedSources) {
      allowedUrls.set(src.url, src.label);
    }
  }

  const suggestedTitles = Array.isArray(rawJson.suggestedTitles)
    ? rawJson.suggestedTitles
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim())
        .slice(0, 3)
    : [story.headline];

  const finalTitles = suggestedTitles.length > 0 ? suggestedTitles : [story.headline];

  const rawThumbs = Array.isArray(rawJson.thumbnailConcepts) ? rawJson.thumbnailConcepts : [];
  const thumbnailConcepts: ThumbnailConcept[] = rawThumbs
    .map((item, idx) => {
      const obj = item as Record<string, unknown>;
      const headlineText =
        typeof obj?.headlineText === 'string' && obj.headlineText.trim()
          ? obj.headlineText.trim()
          : '';
      const visualDirection =
        typeof obj?.visualDirection === 'string' && obj.visualDirection.trim()
          ? obj.visualDirection.trim()
          : 'Clean editorial headline frame with subject visual.';
      if (!headlineText) return null;
      return {
        id: `thumb-${idx + 1}`,
        headlineText,
        visualDirection,
      };
    })
    .filter((t): t is ThumbnailConcept => t !== null)
    .slice(0, 3);

  if (thumbnailConcepts.length === 0) {
    thumbnailConcepts.push({
      id: 'thumb-1',
      headlineText: 'WHAT CHANGED',
      visualDirection: 'High-contrast studio portrait beside a clean headline card.',
    });
  }

  const sectionOrder: { id: ScriptSectionId; defaultTitle: string; defaultCue: string }[] = [
    { id: 'hook', defaultTitle: 'Opening Hook', defaultCue: '0:00 – 0:25' },
    { id: 'what_happened', defaultTitle: 'What Happened', defaultCue: '0:25 – 1:40' },
    { id: 'why_it_matters', defaultTitle: 'Why It Matters', defaultCue: '1:40 – 2:35' },
    { id: 'closing', defaultTitle: 'Balanced Closing & Viewer Question', defaultCue: '2:35 – 3:00' },
  ];

  const rawSections = Array.isArray(rawJson.sections) ? rawJson.sections : [];
  const sectionsById = new Map<string, Record<string, unknown>>();
  for (const sec of rawSections) {
    if (sec && typeof sec === 'object') {
      const s = sec as Record<string, unknown>;
      if (typeof s.id === 'string') {
        sectionsById.set(s.id, s);
      }
    }
  }

  const sections: ScriptSection[] = sectionOrder.map((meta, secIdx) => {
    const rawSec =
      sectionsById.get(meta.id) ??
      (rawSections[secIdx] && typeof rawSections[secIdx] === 'object'
        ? (rawSections[secIdx] as Record<string, unknown>)
        : {});

    const rawBeats = Array.isArray(rawSec.beats) ? rawSec.beats : [];
    const beats: ScriptBeat[] = rawBeats
      .map((beatItem, beatIdx) => {
        const b = beatItem as Record<string, unknown>;
        const text = typeof b?.text === 'string' ? b.text.trim() : '';
        if (!text) return null;

        let verificationStatus: VerificationStatus =
          b.verificationStatus === 'verified' ||
          b.verificationStatus === 'needs_review' ||
          b.verificationStatus === 'editorial'
            ? b.verificationStatus
            : 'needs_review';

        let reviewNote = typeof b.reviewNote === 'string' ? b.reviewNote.trim() : '';

        // Strictly validate every cited URL against the selected story's verified allowlist
        const rawSources = Array.isArray(b.sources) ? b.sources : [];
        const verifiedSources: SourceCitation[] = [];
        let hadUnverifiedUrl = false;

        for (const srcItem of rawSources) {
          const s = srcItem as Record<string, unknown>;
          const cleanUrl = sanitizeHttpUrl(s?.url);
          if (cleanUrl && allowedUrls.has(cleanUrl)) {
            if (!verifiedSources.some((existing) => existing.url === cleanUrl)) {
              const label =
                typeof s?.label === 'string' && s.label.trim()
                  ? s.label.trim().slice(0, 90)
                  : allowedUrls.get(cleanUrl) || story.publisher;
              verifiedSources.push({ label, url: cleanUrl });
            }
          } else if (s?.url) {
            hadUnverifiedUrl = true;
          }
        }

        if (hadUnverifiedUrl) {
          verificationStatus = 'needs_review';
          reviewNote =
            reviewNote ||
            'An external reference could not be verified against the selected story source. Confirm before recording.';
        } else if (verificationStatus === 'verified' && verifiedSources.length === 0) {
          verifiedSources.push({
            label: `${story.publisher} (${story.publishedAt})`,
            url: story.sourceUrl,
          });
        }

        if (verificationStatus === 'needs_review' && !reviewNote) {
          reviewNote = 'Verify this detail or broader context against primary sources before filming.';
        }

        return {
          id: `${meta.id}-beat-${beatIdx + 1}`,
          text,
          verificationStatus,
          reviewNote: verificationStatus === 'needs_review' ? reviewNote : '',
          sources: verifiedSources,
        };
      })
      .filter((b): b is ScriptBeat => b !== null);

    return {
      id: meta.id,
      title:
        typeof rawSec.title === 'string' && rawSec.title.trim()
          ? rawSec.title.trim()
          : meta.defaultTitle,
      timingCue:
        typeof rawSec.timingCue === 'string' && rawSec.timingCue.trim()
          ? rawSec.timingCue.trim()
          : meta.defaultCue,
      deliveryNote:
        typeof rawSec.deliveryNote === 'string' ? rawSec.deliveryNote.trim() : '',
      beats,
    };
  });

  const viewerQuestion =
    typeof rawJson.viewerQuestion === 'string' && rawJson.viewerQuestion.trim()
      ? rawJson.viewerQuestion.trim()
      : 'What do you think this development means for how we build and use AI? Share your take in the comments.';

  const checklist = Array.isArray(rawJson.verificationChecklist)
    ? rawJson.verificationChecklist
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 6)
    : [];

  if (story.isSample) {
    checklist.unshift(
      'This draft is based on a sample archive story. Check the official source link for any newer updates before recording.'
    );
  }

  return {
    storyId: story.id,
    selectedTitle: finalTitles[0],
    suggestedTitles: finalTitles,
    selectedThumbnailId: thumbnailConcepts[0].id,
    thumbnailConcepts,
    estimatedDuration:
      typeof rawJson.estimatedDuration === 'string' && rawJson.estimatedDuration.trim()
        ? rawJson.estimatedDuration.trim()
        : LENGTH_GUIDANCE[config.length].duration,
    sections,
    viewerQuestion,
    verificationChecklist: checklist,
    generatedAt: new Date().toISOString(),
    config,
    isBasedOnSample: story.isSample,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      newsApiConfigured: Boolean(process.env.NEWS_API_KEY?.trim()),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/news', async (req: Request, res: Response) => {
    const requestedMode = typeof req.query.mode === 'string' ? req.query.mode : 'auto';
    const customQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const newsApiConfigured = Boolean(process.env.NEWS_API_KEY?.trim());
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());

    try {
      if (requestedMode === 'live-search' || requestedMode === 'auto') {
        const stories = await fetchLiveOnlineWebNews(customQuery);
        res.json({
          stories,
          feedMode: 'live-search' as FeedMode,
          isSampleFeed: false,
          newsApiConfigured,
          geminiConfigured,
          fetchedAt: new Date().toISOString(),
          notice: customQuery
            ? `Live web results for "${customQuery}" from verified news sources.`
            : 'Live online AI & tech news from TechCrunch, The Verge, MIT Technology Review, and Ars Technica.',
        });
        return;
      }

      if (requestedMode === 'news-api' && newsApiConfigured) {
        const stories = await fetchFromNewsApi(customQuery);
        res.json({
          stories,
          feedMode: 'news-api' as FeedMode,
          isSampleFeed: false,
          newsApiConfigured,
          geminiConfigured,
          fetchedAt: new Date().toISOString(),
        });
        return;
      }

      res.json({
        stories: SAMPLE_STORIES,
        feedMode: 'sample' as FeedMode,
        isSampleFeed: true,
        newsApiConfigured,
        geminiConfigured,
        fetchedAt: new Date().toISOString(),
        notice:
          'Sample stories — Shown when live web search or a news API is not active. Switch to Live Web Search to pull recent online headlines.',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to fetch AI and technology stories.';
      const status = (error as { status?: number })?.status;

      if (status === 403 || status === 400) {
        res.status(status).json({
          error:
            'The Gemini API key could not be validated. Please check your key in Settings > Secrets, or switch to Sample Stories.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'Rate limit reached while searching for live stories. Please wait a moment and try again, or switch to Sample Stories.',
        });
        return;
      }

      res.status(502).json({ error: message });
    }
  });

  app.post('/api/generate-script', async (req: Request, res: Response) => {
    const validated = validateGeneratePayload(req.body as GenerateScriptRequestBody);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Script generation requires GEMINI_API_KEY in Settings > Secrets. Please configure your API key and try again.',
      });
      return;
    }

    const { story, config } = validated;
    const lengthSpec = LENGTH_GUIDANCE[config.length];

    const systemInstruction = `You are a meticulous YouTube producer and editorial fact-checker for an AI & technology channel.
Your job is to turn ONE selected news story into a well-structured, spoken-ready YouTube video script draft in ${config.language}.

NON-NEGOTIABLE FACTUALITY RULES:
1. NEVER invent news events, direct quotes, release dates, funding amounts, benchmark scores, user counts, or URLs.
2. You may ONLY cite the exact verified source URL provided for this story: ${story.sourceUrl}
3. For every script beat (paragraph):
   - Set verificationStatus to "verified" ONLY when every factual claim in that beat is directly supported by the provided story headline, publisher, publication date, summary, or key facts, AND attach the provided source URL in "sources".
   - Set verificationStatus to "needs_review" whenever a beat introduces broader industry context, historical comparison, future implications, or details that cannot be strictly verified from the provided story facts alone. Provide a concrete "reviewNote" telling the creator exactly what to verify before filming.
   - Set verificationStatus to "editorial" for pure opening hooks, transitions, balanced framing, or viewer questions that make no factual claim.
4. Keep the closing balanced (note both potential upside and real limitations/open questions) and end with an engaging viewer question for the comments.
5. Target length: ${lengthSpec.label} (${lengthSpec.wordRange}). Match the requested audience (${AUDIENCE_GUIDANCE[config.audience]}) and tone (${TONE_GUIDANCE[config.tone]}).
6. Write ALL script text, titles, thumbnail text, delivery notes, review notes, viewer question, and checklist items in ${config.language} (keep JSON keys and enum values in English).
7. Always produce exactly 4 sections with ids: "hook", "what_happened", "why_it_matters", "closing".`;

    const userPrompt = `Create a YouTube script draft for this selected story:

Headline: ${story.headline}
Publisher: ${story.publisher}
Publication Date: ${story.publishedAt}
Verified Source URL: ${story.sourceUrl}
Sample Story: ${story.isSample ? 'Yes (reference sample story)' : 'No (live story)'}
Summary: ${story.summary}
Verified Key Facts:
${story.keyFacts.map((fact, idx) => `${idx + 1}. ${fact}`).join('\n')}

Requested Settings:
- Video Length: ${lengthSpec.label} (${lengthSpec.wordRange})
- Audience: ${config.audience}
- Tone: ${config.tone}
- Language: ${config.language}

Make the opening hook genuinely compelling without clickbait falsehoods. Split each section into 2–4 crisp spoken beats so source links sit right next to the exact claims they support.`;

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestedTitles: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Three compelling, accurate YouTube title options.',
                },
                thumbnailConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      headlineText: {
                        type: Type.STRING,
                        description: 'Short 2 to 4 word thumbnail text.',
                      },
                      visualDirection: {
                        type: Type.STRING,
                        description: 'One-sentence visual staging note for the thumbnail.',
                      },
                    },
                    required: ['headlineText', 'visualDirection'],
                  },
                },
                estimatedDuration: {
                  type: Type.STRING,
                  description: 'Estimated spoken runtime, e.g. ~3m 10s.',
                },
                sections: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: {
                        type: Type.STRING,
                        description: 'One of hook, what_happened, why_it_matters, closing.',
                      },
                      title: { type: Type.STRING },
                      timingCue: { type: Type.STRING },
                      deliveryNote: { type: Type.STRING },
                      beats: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            text: {
                              type: Type.STRING,
                              description: 'Spoken narration paragraph.',
                            },
                            verificationStatus: {
                              type: Type.STRING,
                              description: 'Must be verified, needs_review, or editorial.',
                            },
                            reviewNote: {
                              type: Type.STRING,
                              description: 'What to check before filming if needs_review; otherwise empty string.',
                            },
                            sources: {
                              type: Type.ARRAY,
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  label: { type: Type.STRING },
                                  url: { type: Type.STRING },
                                },
                                required: ['label', 'url'],
                              },
                            },
                          },
                          required: ['text', 'verificationStatus', 'reviewNote', 'sources'],
                        },
                      },
                    },
                    required: ['id', 'title', 'timingCue', 'deliveryNote', 'beats'],
                  },
                },
                viewerQuestion: {
                  type: Type.STRING,
                  description: 'Balanced closing question for viewers in the comments.',
                },
                verificationChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Short pre-recording verification reminders.',
                },
              },
              required: [
                'suggestedTitles',
                'thumbnailConcepts',
                'estimatedDuration',
                'sections',
                'viewerQuestion',
                'verificationChecklist',
              ],
            },
          },
        })
      );

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('The model returned an empty script response. Please try again.');
      }

      const rawJson = JSON.parse(text) as Record<string, unknown>;
      const draft = buildVerifiedDraft(rawJson, story, config);
      res.json({ draft });
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (status === 403 || status === 400) {
        res.status(status).json({
          error:
            'Could not authenticate with the Gemini API. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'API quota limit reached. Please wait briefly or check your plan in Settings > Secrets.',
        });
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Script generation failed unexpectedly.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI News to YouTube Script Agent server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
