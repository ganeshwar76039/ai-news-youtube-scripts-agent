import { ExternalLink, FileEdit, Loader2 } from 'lucide-react';
import {
  AUDIENCE_OPTIONS,
  LANGUAGE_OPTIONS,
  TONE_OPTIONS,
  VIDEO_LENGTH_OPTIONS,
  type NewsStory,
  type ScriptConfig,
  type ScriptLanguage,
  type ScriptTone,
  type TargetAudience,
  type VideoLength,
} from '../types/newsScript.ts';
import { formatDateLabel, sanitizeHttpUrl } from '../utils/scriptFormat.ts';

interface ScriptConfigBarProps {
  story: NewsStory | null;
  config: ScriptConfig;
  onChangeConfig: (next: ScriptConfig) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  hasDraftForStory: boolean;
}

export function ScriptConfigBar({
  story,
  config,
  onChangeConfig,
  onGenerate,
  isGenerating,
  hasDraftForStory,
}: ScriptConfigBarProps) {
  const safeUrl = sanitizeHttpUrl(story?.sourceUrl);

  return (
    <section
      id="brief"
      aria-label="Selected story and video brief"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
    >
      {story ? (
        <>
          {/* Selected Story Context */}
          <div className="space-y-2 pb-5 border-b border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {story.isSample && (
                  <>
                    <span className="font-semibold text-amber-800">Sample Story</span>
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

              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 underline decoration-slate-300 underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open primary source</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-snug text-balance">
              {story.headline}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">{story.summary}</p>

            {story.isSample && story.sampleNote && (
              <p className="text-xs text-amber-900 pt-1">{story.sampleNote}</p>
            )}
          </div>

          {/* Video Brief Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Video Length</span>
              <select
                value={config.length}
                onChange={(e) =>
                  onChangeConfig({ ...config, length: e.target.value as VideoLength })
                }
                disabled={isGenerating}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-slate-400 focus:outline-none transition-colors min-h-[42px]"
              >
                {VIDEO_LENGTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({opt.detail})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Audience</span>
              <select
                value={config.audience}
                onChange={(e) =>
                  onChangeConfig({ ...config, audience: e.target.value as TargetAudience })
                }
                disabled={isGenerating}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-slate-400 focus:outline-none transition-colors min-h-[42px]"
              >
                {AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Tone</span>
              <select
                value={config.tone}
                onChange={(e) =>
                  onChangeConfig({ ...config, tone: e.target.value as ScriptTone })
                }
                disabled={isGenerating}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-slate-400 focus:outline-none transition-colors min-h-[42px]"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Language</span>
              <select
                value={config.language}
                onChange={(e) =>
                  onChangeConfig({ ...config, language: e.target.value as ScriptLanguage })
                }
                disabled={isGenerating}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-slate-400 focus:outline-none transition-colors min-h-[42px]"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="text-xs text-slate-500">
              Drafts only — source links are attached beside verified claims, and unverified details are flagged for review.
            </p>
            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 active:bg-red-800 disabled:opacity-65 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Drafting Script...</span>
                </>
              ) : (
                <>
                  <FileEdit className="w-4 h-4" aria-hidden="true" />
                  <span>{hasDraftForStory ? 'Regenerate Script Draft' : 'Generate Script Draft'}</span>
                </>
              )}
            </button>
          </div>
        </>
      ) : (
        <div className="py-6 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Select a story to start your script brief
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Pick any AI or technology story from the feed to configure video length, audience, tone, and language.
          </p>
        </div>
      )}
    </section>
  );
}
