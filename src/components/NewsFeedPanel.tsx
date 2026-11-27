import { ExternalLink, Search, AlertCircle, Globe, FileText, RotateCcw, X } from 'lucide-react';
import {
  NEWS_TOPICS,
  type FeedMode,
  type NewsStory,
  type NewsTopic,
} from '../types/newsScript.ts';
import { formatDateLabel, sanitizeHttpUrl } from '../utils/scriptFormat.ts';

interface NewsFeedPanelProps {
  stories: NewsStory[];
  selectedStoryId: string | null;
  onSelectStory: (story: NewsStory) => void;
  feedMode: FeedMode;
  isSampleFeed: boolean;
  newsApiConfigured: boolean;
  geminiConfigured: boolean;
  notice?: string;
  fetchedAt?: string;
  loading: boolean;
  error: string | null;
  onSwitchMode: (mode: FeedMode) => void;
  onRetry: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeWebQuery: string;
  onSubmitLiveSearch: (q: string) => void;
  selectedTopic: NewsTopic;
  onSelectTopic: (topic: NewsTopic) => void;
  hiddenStoryIds: string[];
  onDismissStory: (storyId: string) => void;
  onRestoreHidden: () => void;
}

export function NewsFeedPanel({
  stories,
  selectedStoryId,
  onSelectStory,
  feedMode,
  isSampleFeed,
  newsApiConfigured,
  geminiConfigured,
  notice,
  fetchedAt,
  loading,
  error,
  onSwitchMode,
  onRetry,
  searchQuery,
  onSearchChange,
  activeWebQuery,
  onSubmitLiveSearch,
  selectedTopic,
  onSelectTopic,
  hiddenStoryIds,
  onDismissStory,
  onRestoreHidden,
}: NewsFeedPanelProps) {
  const hiddenSet = new Set(hiddenStoryIds);
  const visibleStories = stories.filter((s) => !hiddenSet.has(s.id));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isRemoteQueryMatch =
    Boolean(activeWebQuery) && normalizedQuery === activeWebQuery.trim().toLowerCase();

  const filteredStories = visibleStories.filter((story) => {
    const matchesTopic = selectedTopic === 'All' || story.topic === selectedTopic;
    const matchesQuery =
      !normalizedQuery ||
      isRemoteQueryMatch ||
      story.headline.toLowerCase().includes(normalizedQuery) ||
      story.summary.toLowerCase().includes(normalizedQuery) ||
      story.publisher.toLowerCase().includes(normalizedQuery);
    return matchesTopic && matchesQuery;
  });

  return (
    <section
      id="stories"
      aria-label="Recent AI and technology stories"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Panel Header */}
      <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
            Recent AI &amp; Tech Stories
          </h1>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {loading ? 'Loading...' : `${filteredStories.length} of ${visibleStories.length}`}
          </span>
        </div>

        {/* Interactive Feed Source Mode Switcher */}
        <div
          role="group"
          aria-label="News feed source"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            onClick={() => onSwitchMode('live-search')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
              feedMode === 'live-search'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Live Web Search</span>
          </button>
          {newsApiConfigured && (
            <button
              type="button"
              onClick={() => onSwitchMode('news-api')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                feedMode === 'news-api'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>News API</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSwitchMode('sample')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
              feedMode === 'sample'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Sample Stories</span>
          </button>
        </div>

        {/* Transparent Sample Notice */}
        {isSampleFeed && !loading && !error && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
            <span className="font-semibold">Sample stories active:</span>{' '}
            {notice ||
              'Clearly labeled reference stories linking to official announcements for drafting.'}
          </div>
        )}

        {!isSampleFeed && notice && !loading && !error && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 leading-relaxed">
            <span>{notice}</span>
            {activeWebQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSubmitLiveSearch('');
                }}
                className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset search
              </button>
            )}
          </div>
        )}

        {/* Search Input & Live Web Topic Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (feedMode !== 'sample') {
              onSubmitLiveSearch(searchQuery);
            }
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                feedMode === 'sample'
                  ? 'Filter sample headlines or publishers...'
                  : 'Search live AI news (e.g. robotics, chips)...'
              }
              aria-label="Search or filter AI and technology stories"
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-400 focus:outline-none transition-colors"
            />
          </div>
          {feedMode !== 'sample' && (
            <button
              type="submit"
              disabled={loading}
              className="px-3.5 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              Search Web
            </button>
          )}
        </form>

        {/* Topic Filter Buttons */}
        <div
          role="group"
          aria-label="Filter stories by topic"
          className="flex items-center gap-1 overflow-x-auto pb-0.5"
        >
          {NEWS_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => onSelectTopic(topic)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                selectedTopic === topic
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Stories Body */}
      <div className="divide-y divide-slate-200">
        {loading ? (
          <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading stories">
            {feedMode === 'live-search' && (
              <div className="px-5 sm:px-6 py-3 bg-slate-50 text-xs text-slate-600">
                Searching the live web for recent AI &amp; technology stories...
              </div>
            )}
            {[1, 2, 3, 4].map((skeleton) => (
              <div key={skeleton} className="p-5 sm:p-6 space-y-2.5 animate-pulse">
                <div className="h-3 w-44 bg-slate-200 rounded" />
                <div className="h-4 w-11/12 bg-slate-200 rounded" />
                <div className="h-4 w-3/4 bg-slate-200 rounded" />
                <div className="h-3 w-full bg-slate-100 rounded mt-2" />
                <div className="h-3 w-5/6 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-left space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-slate-900">Could not load stories</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
              {feedMode !== 'sample' && (
                <button
                  type="button"
                  onClick={() => onSwitchMode('sample')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[40px]"
                >
                  <span>Use Sample Stories</span>
                </button>
              )}
            </div>
          </div>
        ) : filteredStories.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">No matching stories</p>
            <p className="text-sm text-slate-600">
              {stories.length === 0
                ? 'No recent stories were returned for this source.'
                : 'No stories match your current search or topic filter.'}
            </p>
            <div className="pt-1 flex justify-center gap-2">
              {(searchQuery || selectedTopic !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSelectTopic('All');
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[40px]"
                >
                  Clear Filters
                </button>
              )}
              {stories.length === 0 && (
                <button
                  type="button"
                  onClick={() => onSwitchMode('sample')}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
                >
                  Load Sample Stories
                </button>
              )}
            </div>
          </div>
        ) : (
          filteredStories.map((story) => {
            const isSelected = story.id === selectedStoryId;
            const safeUrl = sanitizeHttpUrl(story.sourceUrl);

            return (
              <article
                key={story.id}
                className={`p-5 sm:p-6 transition-colors ${
                  isSelected ? 'bg-slate-50/90' : 'bg-white hover:bg-slate-50/60'
                }`}
              >
                {/* Unboxed quiet metadata line — zero pills */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    {story.isSample && (
                      <>
                        <span className="font-semibold text-amber-800">Sample</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-700">{story.publisher}</span>
                    <span aria-hidden="true">·</span>
                    <time className="font-mono tabular-nums" dateTime={story.publishedAt}>
                      {formatDateLabel(story.publishedAt)}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span>{story.topic}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDismissStory(story.id)}
                    title="Hide story"
                    aria-label={`Hide "${story.headline}"`}
                    className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded p-1 -mt-1 -mr-1 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Story Headline & Selection Button */}
                <button
                  type="button"
                  onClick={() => onSelectStory(story)}
                  aria-pressed={isSelected}
                  className="block w-full text-left group focus-visible:outline-2 focus-visible:outline-offset-2 rounded cursor-pointer"
                >
                  <h2
                    className={`font-display text-base font-semibold leading-snug tracking-tight transition-colors ${
                      isSelected ? 'text-red-700' : 'text-slate-900 group-hover:text-red-700'
                    }`}
                  >
                    {story.headline}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {story.summary}
                  </p>
                </button>

                {/* Story Footer Actions */}
                <div className="mt-3.5 flex items-center justify-between gap-4 text-xs">
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-600 transition-colors"
                    >
                      <span>Read source</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-slate-400">Source unavailable</span>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectStory(story)}
                    className={`font-medium transition-colors cursor-pointer py-1 px-2 rounded ${
                      isSelected
                        ? 'text-red-700 bg-red-50'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {isSelected ? 'Selected for script' : 'Select story'}
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Quiet Last Updated Footer */}
      {fetchedAt && !loading && !error && (
        <div className="px-5 sm:px-6 py-3 border-t border-slate-200 bg-slate-50/70 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span>
              {isSampleFeed ? 'Sample library' : feedMode === 'live-search' ? 'Live web · spam filtered' : 'News API · spam filtered'}
            </span>
            {hiddenStoryIds.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onRestoreHidden}
                  className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
                >
                  Restore hidden ({hiddenStoryIds.length})
                </button>
              </>
            )}
          </div>
          <span className="font-mono tabular-nums">
            Updated {new Date(fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      )}
    </section>
  );
}
