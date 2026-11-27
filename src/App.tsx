import { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/TopBar.tsx';
import { NewsFeedPanel } from './components/NewsFeedPanel.tsx';
import { ScriptConfigBar } from './components/ScriptConfigBar.tsx';
import { ScriptStudio } from './components/ScriptStudio.tsx';
import type {
  FeedMode,
  NewsFeedResponse,
  NewsStory,
  NewsTopic,
  ScriptConfig,
  ScriptDraft,
} from './types/newsScript.ts';

const DEFAULT_CONFIG: ScriptConfig = {
  length: 'brief',
  audience: 'general',
  tone: 'analytical',
  language: 'English',
};

export default function App() {
  const [stories, setStories] = useState<NewsStory[]>([]);
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
  const [feedMode, setFeedMode] = useState<FeedMode>('live-search');
  const [isSampleFeed, setIsSampleFeed] = useState<boolean>(false);
  const [newsApiConfigured, setNewsApiConfigured] = useState<boolean>(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(true);
  const [feedNotice, setFeedNotice] = useState<string | undefined>(undefined);
  const [fetchedAt, setFetchedAt] = useState<string | undefined>(undefined);
  const [newsLoading, setNewsLoading] = useState<boolean>(true);
  const [newsError, setNewsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeWebQuery, setActiveWebQuery] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<NewsTopic>('All');
  const [hiddenStoryIds, setHiddenStoryIds] = useState<string[]>([]);

  const [config, setConfig] = useState<ScriptConfig>(DEFAULT_CONFIG);
  const [draftsByStoryId, setDraftsByStoryId] = useState<Record<string, ScriptDraft>>({});
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [scriptError, setScriptError] = useState<string | null>(null);

  const [mobileTab, setMobileTab] = useState<'stories' | 'studio'>('stories');
  const [activeNavSection, setActiveNavSection] = useState<'stories' | 'brief' | 'studio'>('stories');

  const fetchNews = useCallback(async (requestedMode: 'auto' | FeedMode, query?: string) => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      const params = new URLSearchParams({ mode: requestedMode });
      const cleanQ = (query ?? '').trim();
      if (cleanQ && requestedMode !== 'sample') {
        params.set('q', cleanQ);
      }
      const response = await fetch(`/api/news?${params.toString()}`);
      const payload = (await response.json()) as NewsFeedResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Failed to load stories (${response.status})`);
      }

      setStories(payload.stories);
      setFeedMode(payload.feedMode);
      setIsSampleFeed(payload.isSampleFeed);
      setNewsApiConfigured(payload.newsApiConfigured);
      setGeminiConfigured(payload.geminiConfigured);
      setFeedNotice(payload.notice);
      setFetchedAt(payload.fetchedAt);
      setActiveWebQuery(payload.feedMode === 'sample' ? '' : cleanQ);

      setSelectedStoryId((prevId) => {
        if (prevId && payload.stories.some((s) => s.id === prevId)) {
          return prevId;
        }
        return payload.stories[0]?.id ?? null;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach the news service.';
      setNewsError(msg);
    } finally {
      setNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNews('auto');
  }, [fetchNews]);

  const selectedStory = stories.find((s) => s.id === selectedStoryId) ?? null;
  const activeDraft = selectedStory ? draftsByStoryId[selectedStory.id] ?? null : null;

  const handleSelectStory = (story: NewsStory) => {
    setSelectedStoryId(story.id);
    setScriptError(null);
    setActiveNavSection('brief');
    setMobileTab('studio');
  };

  const handleGenerateScript = async () => {
    if (!selectedStory) return;
    setIsGenerating(true);
    setScriptError(null);
    setActiveNavSection('studio');
    setMobileTab('studio');

    try {
      const response = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          story: selectedStory,
          config,
        }),
      });

      const payload = (await response.json()) as { draft?: ScriptDraft; error?: string };
      if (!response.ok || !payload.draft) {
        throw new Error(payload.error || `Failed to generate script (${response.status})`);
      }

      setDraftsByStoryId((prev) => ({
        ...prev,
        [selectedStory.id]: payload.draft!,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate script draft.';
      setScriptError(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateDraft = (updated: ScriptDraft) => {
    setDraftsByStoryId((prev) => ({
      ...prev,
      [updated.storyId]: updated,
    }));
  };

  const handleRefresh = () => {
    void fetchNews(feedMode, activeWebQuery);
  };

  const handleSwitchMode = (mode: FeedMode) => {
    setFeedMode(mode);
    setSelectedTopic('All');
    void fetchNews(mode, mode === 'sample' ? '' : activeWebQuery);
  };

  const handleLiveSearchSubmit = (query: string) => {
    const clean = query.trim();
    const targetMode: FeedMode = feedMode === 'news-api' ? 'news-api' : 'live-search';
    setFeedMode(targetMode);
    setSelectedTopic('All');
    void fetchNews(targetMode, clean);
  };

  const handleDismissStory = (storyId: string) => {
    setHiddenStoryIds((prev) => (prev.includes(storyId) ? prev : [...prev, storyId]));
    setSelectedStoryId((prevSelected) => {
      if (prevSelected !== storyId) return prevSelected;
      const nextVisible = stories.find(
        (s) => s.id !== storyId && !hiddenStoryIds.includes(s.id)
      );
      return nextVisible?.id ?? null;
    });
  };

  const handleRestoreHidden = () => {
    setHiddenStoryIds([]);
  };

  const handleNavigate = (section: 'stories' | 'brief' | 'studio') => {
    setActiveNavSection(section);
    if (section === 'stories') {
      setMobileTab('stories');
    } else {
      setMobileTab('studio');
    }
    const target = document.getElementById(section);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        onRefresh={handleRefresh}
        isRefreshing={newsLoading}
        activeSection={activeNavSection}
        onNavigate={handleNavigate}
      />

      {/* Mobile Compact Switcher (non-sticky so sticky chrome stays <= 15% of viewport) */}
      <div className="lg:hidden px-4 pt-3">
        <div
          role="tablist"
          aria-label="Workspace view"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'stories'}
            onClick={() => setMobileTab('stories')}
            className={`py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[40px] ${
              mobileTab === 'stories'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Stories ({stories.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'studio'}
            onClick={() => setMobileTab('studio')}
            className={`py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[40px] ${
              mobileTab === 'studio'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Script Studio
          </button>
        </div>
      </div>

      {/* Main Responsive Editorial Workbench */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[410px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] gap-6 items-start">
          {/* Left Column: News Feed */}
          <div className={mobileTab === 'stories' ? 'block' : 'hidden lg:block'}>
            <NewsFeedPanel
              stories={stories}
              selectedStoryId={selectedStoryId}
              onSelectStory={handleSelectStory}
              feedMode={feedMode}
              isSampleFeed={isSampleFeed}
              newsApiConfigured={newsApiConfigured}
              geminiConfigured={geminiConfigured}
              notice={feedNotice}
              fetchedAt={fetchedAt}
              loading={newsLoading}
              error={newsError}
              onSwitchMode={handleSwitchMode}
              onRetry={() => void fetchNews(feedMode, activeWebQuery)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeWebQuery={activeWebQuery}
              onSubmitLiveSearch={handleLiveSearchSubmit}
              selectedTopic={selectedTopic}
              onSelectTopic={setSelectedTopic}
              hiddenStoryIds={hiddenStoryIds}
              onDismissStory={handleDismissStory}
              onRestoreHidden={handleRestoreHidden}
            />
          </div>

          {/* Right Column: Brief Config + Script Studio */}
          <div
            className={`space-y-6 min-w-0 ${
              mobileTab === 'studio' ? 'block' : 'hidden lg:block'
            }`}
          >
            <ScriptConfigBar
              story={selectedStory}
              config={config}
              onChangeConfig={setConfig}
              onGenerate={handleGenerateScript}
              isGenerating={isGenerating}
              hasDraftForStory={Boolean(activeDraft)}
            />

            <ScriptStudio
              story={selectedStory}
              draft={activeDraft}
              onUpdateDraft={handleUpdateDraft}
              isGenerating={isGenerating}
              error={scriptError}
              onRetryGenerate={handleGenerateScript}
            />
          </div>
        </div>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>AI News to YouTube Script Agent</span>
          <span>Drafts only · Verify flagged claims against primary sources before recording</span>
        </div>
      </footer>
    </div>
  );
}
