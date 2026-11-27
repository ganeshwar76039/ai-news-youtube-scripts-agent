import type { NewsStory, NewsTopic } from '../src/types/newsScript.ts';

interface FeedSource {
  name: string;
  url: string;
  kind: 'rss' | 'atom';
}

const LIVE_AI_FEEDS: FeedSource[] = [
  {
    name: 'TechCrunch',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    kind: 'rss',
  },
  {
    name: 'The Verge',
    url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    kind: 'atom',
  },
  {
    name: 'MIT Technology Review',
    url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed',
    kind: 'rss',
  },
  {
    name: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
    kind: 'rss',
  },
];

// Promotional, shopping, press-release wire, and low-signal stock-spam blockers
const SPAM_TEXT_PATTERNS: RegExp[] = [
  /\b(black friday|cyber monday|prime day|gift guide|buying guide|holiday deals?|best deals?|flash sale|deal alert|lowest price|price drop)\b/i,
  /\b(\d+%\s*off|save\s*\$\d+|coupon code|promo code|discount code|where to buy|best\s+[\w\s]{2,25}\s+to buy)\b/i,
  /\b(sponsored|advertorial|partner content|paid post|press release|webinar|register now|sign up for our newsletter|subscribe now|podcast episode|listen to the episode)\b/i,
  /\b(stock to buy|stocks to buy|should you buy|price prediction|wall street analysts|earnings call transcript|dividend yield|motley fool)\b/i,
  /\b(want to buy your kid|best gifts|christmas gifts|toy this christmas|earbuds and charging case)\b/i,
];

const SPAM_URL_PATTERNS: RegExp[] = [
  /\/(deals|shopping|gift-guides?|sponsored|coupons|promo|podcasts?|events|webinars|press-releases?|buying-guides?)\b/i,
];

const SPAM_PUBLISHERS: RegExp[] = [
  /\b(pr\s?newswire|globe\s?newswire|business\s?wire|accesswire|ein\s?presswire|motley fool|zacks|investorplace|tipranks|benzinga|marketbeat|24\/7 wall st|barchart|stocknews|seeking alpha|guru\s?focus|yahoo finance)\b/i,
];

// Core AI & frontier-tech relevance keywords
const AI_RELEVANCE_PATTERN =
  /\b(ai|artificial intelligence|openai|anthropic|claude|chatgpt|gemini|deepmind|llm|llms|large language model|language model|machine learning|neural network|generative ai|nvidia|gpu|gpus|tpu|ai chip|semiconductor|data center|datacenter|character\.ai|mistral|hugging face|meta ai|copilot|deepfake|agentic|ai agent|inference|foundation model|open-weight|open weight|perplexity|xai|grok|sora|robotics|humanoid robot|autonomous)\b/i;

// Exclude pure entertainment / gaming opinion pieces that only mention AI in passing
const OFF_TOPIC_HEADLINE_PATTERN =
  /\b(grand theft auto|gta\s?vi|video game review|movie review|tv show|box office|nfl|nba|horoscope|wordle|connections hints)\b/i;

const STOP_WORDS = new Set([
  'about', 'after', 'against', 'amid', 'and', 'are', 'been', 'being', 'between', 'calls',
  'could', 'from', 'have', 'into', 'just', 'make', 'more', 'most', 'near', 'news', 'over',
  'plan', 'plans', 'proves', 'says', 'show', 'some', 'stop', 'that', 'their', 'them', 'then',
  'there', 'these', 'they', 'this', 'trying', 'under', 'users', 'want', 'what', 'when',
  'where', 'which', 'while', 'will', 'with', 'would', 'your',
]);

export function isSpamOrLowQualityStory(
  headline: string,
  summary: string,
  publisher: string,
  url: string,
  requireStrictAiRelevance = true
): boolean {
  const combined = `${headline} ${summary}`;

  if (SPAM_PUBLISHERS.some((rx) => rx.test(publisher))) {
    return true;
  }
  if (SPAM_URL_PATTERNS.some((rx) => rx.test(url))) {
    return true;
  }
  if (SPAM_TEXT_PATTERNS.some((rx) => rx.test(combined))) {
    return true;
  }
  if (OFF_TOPIC_HEADLINE_PATTERN.test(headline)) {
    return true;
  }
  // Excessive punctuation / all-caps clickbait headlines
  if (/[!?]{2,}/.test(headline)) {
    return true;
  }
  const lettersOnly = headline.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length > 15 && lettersOnly === lettersOnly.toUpperCase()) {
    return true;
  }

  if (requireStrictAiRelevance && !AI_RELEVANCE_PATTERN.test(combined)) {
    return true;
  }

  return false;
}

function getSignificantTokens(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9.\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return new Set(words);
}

export function isNearDuplicateStory(a: NewsStory, b: NewsStory): boolean {
  if (a.sourceUrl === b.sourceUrl) return true;

  const normA = a.headline.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const normB = b.headline.toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (normA === normB || (normA.length > 25 && normB.includes(normA.slice(0, 35)))) {
    return true;
  }

  const tokensA = getSignificantTokens(a.headline);
  const tokensB = getSignificantTokens(b.headline);
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let overlap = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) overlap++;
  }

  const minSize = Math.min(tokensA.size, tokensB.size);
  // If 45%+ of the shorter headline's meaningful words match (and at least 3 words), treat as duplicate coverage
  return overlap >= 3 && overlap / minSize >= 0.45;
}

function sanitizeHttpUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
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

function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&apos;': "'",
    '&#39;': "'",
    '&nbsp;': ' ',
    '&mdash;': '—',
    '&ndash;': '–',
    '&hellip;': '…',
    '&lsquo;': '‘',
    '&rsquo;': '’',
    '&ldquo;': '“',
    '&rdquo;': '”',
  };

  let out = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  out = out.replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number.parseInt(dec, 10);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
  });
  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
  });
  for (let pass = 0; pass < 2; pass++) {
    out = out.replace(
      /&(?:amp|lt|gt|quot|apos|#39|nbsp|mdash|ndash|hellip|lsquo|rsquo|ldquo|rdquo);/g,
      (entity) => named[entity] ?? entity
    );
  }
  return out;
}

function stripHtml(input: string): string {
  const decoded = decodeHtmlEntities(input);
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTagContent(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match && match[1] ? match[1].trim() : '';
}

function extractAtomLink(block: string): string {
  const altMatch = block.match(
    /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i
  );
  if (altMatch?.[1]) return decodeHtmlEntities(altMatch[1]);

  const hrefFirstAlt = block.match(
    /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["'][^>]*\/?>/i
  );
  if (hrefFirstAlt?.[1]) return decodeHtmlEntities(hrefFirstAlt[1]);

  const anyLink = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  return anyLink?.[1] ? decodeHtmlEntities(anyLink[1]) : '';
}

function inferTopic(text: string): Exclude<NewsTopic, 'All'> {
  const lower = text.toLowerCase();
  if (
    /\b(policy|regulation|regulator|act|law|copyright|governance|nist|congress|senate|eu|safety|compliance|antitrust|lawsuit|sue|attorneys? general|state ags?|fcc|ftc|doj|ban|banned|court|patent|export controls?|bankruptcy)\b/.test(
      lower
    )
  ) {
    return 'Policy';
  }
  if (
    /\b(chip|chips|gpu|gpus|npu|tpu|nvidia|amd|intel|silicon|hardware|edge|device|datacenter|data center|server|compute|semiconductor|robot|robotics|satellites?)\b/.test(
      lower
    )
  ) {
    return 'Hardware';
  }
  if (
    /\b(tool|sdk|protocol|agent|framework|ide|coding|workflow|api|open source|github|c2pa|browser|app|feature|assistant|search|chatgpt|workspace)\b/.test(
      lower
    )
  ) {
    return 'Tools';
  }
  return 'Models';
}

function parseIsoDate(rawDate: string): { isoDate: string; timestamp: number } {
  const cleaned = stripHtml(rawDate);
  if (!cleaned) {
    return { isoDate: 'Recent', timestamp: 0 };
  }
  const parsed = new Date(cleaned);
  if (Number.isNaN(parsed.getTime())) {
    return { isoDate: 'Recent', timestamp: 0 };
  }
  return {
    isoDate: parsed.toISOString().slice(0, 10),
    timestamp: parsed.getTime(),
  };
}

interface ParsedStoryEntry {
  story: NewsStory;
  timestamp: number;
}

function parseFeedXml(xml: string, source: FeedSource, strictAiRelevance: boolean): ParsedStoryEntry[] {
  const entries: ParsedStoryEntry[] = [];
  const itemRegex =
    source.kind === 'atom'
      ? /<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi
      : /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;

  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle = extractTagContent(block, 'title');
    const headline = stripHtml(rawTitle);

    const rawLink =
      source.kind === 'atom' ? extractAtomLink(block) : stripHtml(extractTagContent(block, 'link'));
    const sourceUrl = sanitizeHttpUrl(rawLink);

    const rawDate =
      source.kind === 'atom'
        ? extractTagContent(block, 'published') || extractTagContent(block, 'updated')
        : extractTagContent(block, 'pubDate') || extractTagContent(block, 'dc:date');
    const { isoDate, timestamp } = parseIsoDate(rawDate);

    const rawSummary =
      source.kind === 'atom'
        ? extractTagContent(block, 'summary') || extractTagContent(block, 'content')
        : extractTagContent(block, 'description');

    let summary = stripHtml(rawSummary);
    if (summary.length > 320) {
      const cut = summary.slice(0, 315);
      const lastSpace = cut.lastIndexOf(' ');
      summary = `${(lastSpace > 180 ? cut.slice(0, lastSpace) : cut).trim()}…`;
    }

    if (!headline || !sourceUrl) continue;

    if (isSpamOrLowQualityStory(headline, summary, source.name, sourceUrl, strictAiRelevance)) {
      continue;
    }

    if (!summary) {
      summary = `Reported by ${source.name}. Open the primary source link for full reporting details.`;
    }

    const combinedText = `${headline} ${summary}`;

    entries.push({
      timestamp,
      story: {
        id: `web-${source.name.toLowerCase().replace(/\s+/g, '-')}-${index}-${Buffer.from(sourceUrl).toString('base64').slice(0, 10)}`,
        headline,
        publisher: source.name,
        publishedAt: isoDate,
        sourceUrl,
        summary,
        topic: inferTopic(combinedText),
        keyFacts: [
          `${source.name} reported: ${headline}`,
          ...(summary && !summary.startsWith('Reported by') ? [summary] : []),
        ],
        isSample: false,
      },
    });

    index++;
    if (index >= 10) break;
  }

  return entries;
}

function parseGoogleNewsSearchXml(xml: string, strictAiRelevance: boolean): ParsedStoryEntry[] {
  const entries: ParsedStoryEntry[] = [];
  const itemRegex = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle = stripHtml(extractTagContent(block, 'title'));
    const rawSource = stripHtml(extractTagContent(block, 'source'));
    const rawLink = stripHtml(extractTagContent(block, 'link'));
    const sourceUrl = sanitizeHttpUrl(rawLink);
    const { isoDate, timestamp } = parseIsoDate(extractTagContent(block, 'pubDate'));

    if (!rawTitle || !sourceUrl) continue;

    let publisher = rawSource || 'News Source';
    let headline = rawTitle;
    const dashIndex = rawTitle.lastIndexOf(' - ');
    if (dashIndex > 20) {
      const suffix = rawTitle.slice(dashIndex + 3).trim();
      if (!rawSource || suffix.toLowerCase() === rawSource.toLowerCase()) {
        headline = rawTitle.slice(0, dashIndex).trim();
        publisher = suffix || publisher;
      }
    }

    if (isSpamOrLowQualityStory(headline, '', publisher, sourceUrl, strictAiRelevance)) {
      continue;
    }

    const summary = `Published by ${publisher} (${isoDate}). Open the primary source article to verify full details before recording.`;

    entries.push({
      timestamp,
      story: {
        id: `gnews-${index}-${Buffer.from(sourceUrl).toString('base64').slice(0, 10)}`,
        headline,
        publisher,
        publishedAt: isoDate,
        sourceUrl,
        summary,
        topic: inferTopic(headline),
        keyFacts: [`${publisher} reported: ${headline}`],
        isSample: false,
      },
    });

    index++;
    if (index >= 12) break;
  }

  return entries;
}

async function fetchXmlText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'AI-News-YouTube-Script-Agent/1.0 (+https://ai.studio)',
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Upstream feed returned HTTP ${response.status}`);
  }
  return await response.text();
}

export async function fetchLiveOnlineWebNews(customQuery?: string): Promise<NewsStory[]> {
  const cleanQuery = customQuery?.trim().slice(0, 120) || '';
  const allEntries: ParsedStoryEntry[] = [];

  if (cleanQuery) {
    const searchUrl = new URL('https://news.google.com/rss/search');
    searchUrl.searchParams.set('q', `${cleanQuery} (AI OR "artificial intelligence" OR technology)`);
    searchUrl.searchParams.set('hl', 'en-US');
    searchUrl.searchParams.set('gl', 'US');
    searchUrl.searchParams.set('ceid', 'US:en');

    const [gnewsResult, ...feedResults] = await Promise.allSettled([
      fetchXmlText(searchUrl.toString()).then((xml) => parseGoogleNewsSearchXml(xml, false)),
      ...LIVE_AI_FEEDS.map((feed) =>
        fetchXmlText(feed.url).then((xml) =>
          parseFeedXml(xml, feed, false).filter(({ story }) => {
            const hay = `${story.headline} ${story.summary} ${story.publisher}`.toLowerCase();
            return hay.includes(cleanQuery.toLowerCase());
          })
        )
      ),
    ]);

    for (const res of feedResults) {
      if (res.status === 'fulfilled') {
        allEntries.push(...res.value);
      }
    }
    if (gnewsResult.status === 'fulfilled') {
      allEntries.push(...gnewsResult.value);
    }
  } else {
    const results = await Promise.allSettled(
      LIVE_AI_FEEDS.map((feed) => fetchXmlText(feed.url).then((xml) => parseFeedXml(xml, feed, true)))
    );

    for (const result of results) {
      if (result.status === 'fulfilled') {
        allEntries.push(...result.value);
      }
    }

    if (allEntries.length === 0) {
      const gnewsUrl =
        'https://news.google.com/rss/search?q=artificial+intelligence+technology+when:7d&hl=en-US&gl=US&ceid=US:en';
      const xml = await fetchXmlText(gnewsUrl);
      allEntries.push(...parseGoogleNewsSearchXml(xml, true));
    }
  }

  if (allEntries.length === 0) {
    throw new Error(
      cleanQuery
        ? `No quality live AI & tech stories matched "${cleanQuery}". Try another keyword or clear your search.`
        : 'Could not reach live online AI news feeds right now. Please try again or switch to Sample Stories.'
    );
  }

  // Sort newest first, then remove exact and near-duplicate stories covering the same event
  const sorted = allEntries.sort((a, b) => b.timestamp - a.timestamp);
  const kept: NewsStory[] = [];

  for (const { story } of sorted) {
    const duplicate = kept.some((existing) => isNearDuplicateStory(existing, story));
    if (!duplicate) {
      kept.push(story);
    }
    if (kept.length >= 10) break;
  }

  return kept;
}
