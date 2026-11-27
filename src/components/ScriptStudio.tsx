import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { NewsStory, ScriptBeat, ScriptDraft, ScriptSectionId } from '../types/newsScript.ts';
import {
  draftToMarkdown,
  draftToPlainText,
  estimateSpokenDuration,
  getDraftWordCount,
  sanitizeHttpUrl,
} from '../utils/scriptFormat.ts';

interface ScriptStudioProps {
  story: NewsStory | null;
  draft: ScriptDraft | null;
  onUpdateDraft: (updated: ScriptDraft) => void;
  isGenerating: boolean;
  error: string | null;
  onRetryGenerate: () => void;
}

export function ScriptStudio({
  story,
  draft,
  onUpdateDraft,
  isGenerating,
  error,
  onRetryGenerate,
}: ScriptStudioProps) {
  const [editorView, setEditorView] = useState<'structured' | 'manuscript'>('structured');
  const [manuscriptText, setManuscriptText] = useState('');
  const [isManuscriptDirty, setIsManuscriptDirty] = useState(false);
  const [copiedFormat, setCopiedFormat] = useState<'idle' | 'copied'>('idle');
  const [showOnlyReview, setShowOnlyReview] = useState(false);

  // Sync manuscript text when a fresh draft arrives or structured edits occur
  useEffect(() => {
    if (draft && story && !isManuscriptDirty) {
      setManuscriptText(draftToMarkdown(draft, story));
    }
  }, [draft, story, isManuscriptDirty]);

  // Reset dirty flag when switching to a completely new generated draft
  useEffect(() => {
    setIsManuscriptDirty(false);
    setShowOnlyReview(false);
  }, [draft?.generatedAt]);

  const handleCopy = async () => {
    if (!draft || !story) return;
    const content =
      editorView === 'manuscript' && isManuscriptDirty
        ? manuscriptText
        : draftToMarkdown(draft, story);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFormat('copied');
      window.setTimeout(() => setCopiedFormat('idle'), 2000);
    } catch {
      // Fallback copy via temporary textarea
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedFormat('copied');
      window.setTimeout(() => setCopiedFormat('idle'), 2000);
    }
  };

  const handleDownload = (format: 'md' | 'txt') => {
    if (!draft || !story) return;
    const content =
      editorView === 'manuscript' && isManuscriptDirty
        ? manuscriptText
        : format === 'md'
          ? draftToMarkdown(draft, story)
          : draftToPlainText(draft, story);

    const slug = draft.selectedTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'youtube-script-draft'}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const updateBeat = (
    sectionId: ScriptSectionId,
    beatId: string,
    updater: (beat: ScriptBeat) => ScriptBeat
  ) => {
    if (!draft) return;
    setIsManuscriptDirty(false);
    onUpdateDraft({
      ...draft,
      sections: draft.sections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, beats: sec.beats.map((b) => (b.id === beatId ? updater(b) : b)) }
          : sec
      ),
    });
  };

  const addBeat = (sectionId: ScriptSectionId) => {
    if (!draft) return;
    setIsManuscriptDirty(false);
    const newBeat: ScriptBeat = {
      id: `${sectionId}-custom-${Date.now()}`,
      text: '',
      verificationStatus: 'needs_review',
      reviewNote: 'Creator-added line — verify facts or add source link before recording.',
      sources: [],
    };
    onUpdateDraft({
      ...draft,
      sections: draft.sections.map((sec) =>
        sec.id === sectionId ? { ...sec, beats: [...sec.beats, newBeat] } : sec
      ),
    });
  };

  const removeBeat = (sectionId: ScriptSectionId, beatId: string) => {
    if (!draft) return;
    setIsManuscriptDirty(false);
    onUpdateDraft({
      ...draft,
      sections: draft.sections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, beats: sec.beats.filter((b) => b.id !== beatId) }
          : sec
      ),
    });
  };

  // Loading State
  if (isGenerating) {
    return (
      <section
        id="studio"
        aria-label="Generating script draft"
        aria-busy="true"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Drafting your YouTube script...
            </h2>
            <p className="text-xs text-slate-500">
              Structuring sections, attaching source links beside claims, and flagging anything that needs verification.
            </p>
          </div>
        </div>

        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-24 bg-slate-100 rounded-lg" />
            <div className="h-24 bg-slate-100 rounded-lg" />
          </div>
          {[1, 2, 3].map((row) => (
            <div key={row} className="space-y-3 pt-4 border-t border-slate-100">
              <div className="h-4 w-48 bg-slate-200 rounded" />
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_270px] gap-4">
                <div className="space-y-2">
                  <div className="h-3.5 w-full bg-slate-100 rounded" />
                  <div className="h-3.5 w-11/12 bg-slate-100 rounded" />
                  <div className="h-3.5 w-4/5 bg-slate-100 rounded" />
                </div>
                <div className="h-16 bg-slate-100 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // Error State
  if (error) {
    return (
      <section
        id="studio"
        aria-label="Script generation error"
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Script draft could not be generated
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">{error}</p>
          </div>
        </div>
        <div>
          <button
            type="button"
            onClick={onRetryGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      </section>
    );
  }

  // Empty State (No Draft Yet)
  if (!draft || !story) {
    return (
      <section
        id="studio"
        aria-label="Script studio ready"
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-2 max-w-2xl">
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
            Script Studio
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Choose a story from the left feed, adjust your video length, audience, tone, and language above, and generate a source-backed draft.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-4 border-t border-slate-200">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">01. Opening Hook &amp; Packaging</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Three accurate YouTube title options, concise thumbnail text concepts, and an immediate opening hook without fabricated clickbait.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">02. Clear Explanation &amp; Impact</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Plain-language breakdown of what happened and why the story matters, tailored to your chosen audience and tone.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">03. Source Links Beside Claims</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Every verified claim is paired directly with its source link. Any broader context that cannot be verified from the story is marked for review.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">04. Editable Draft Export</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Edit lines in place or in full manuscript view, check off review flags, and copy or download as Markdown or plain text. Drafts only.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Computed metrics for populated draft
  const allBeats = draft.sections.flatMap((s) => s.beats);
  const verifiedCount = allBeats.filter((b) => b.verificationStatus === 'verified').length;
  const reviewCount = allBeats.filter((b) => b.verificationStatus === 'needs_review').length;
  const wordCount =
    editorView === 'manuscript' && isManuscriptDirty
      ? manuscriptText.trim().split(/\s+/).filter(Boolean).length
      : getDraftWordCount(draft);
  const liveDuration = estimateSpokenDuration(wordCount);
  const selectedThumb =
    draft.thumbnailConcepts.find((t) => t.id === draft.selectedThumbnailId) ??
    draft.thumbnailConcepts[0];

  return (
    <section
      id="studio"
      aria-label="YouTube script draft editor"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Studio Toolbar */}
      <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Script Draft
            </h2>
            {/* Clean unboxed tabular metadata — zero pills */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
              <span className="font-mono tabular-nums">{wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Est. {liveDuration}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-medium tabular-nums">
                {verifiedCount} verified
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-medium tabular-nums ${
                  reviewCount > 0 ? 'text-amber-800' : 'text-slate-500'
                }`}
              >
                {reviewCount} needs review
              </span>
              {draft.isBasedOnSample && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-800">Sample source</span>
                </>
              )}
            </div>
          </div>

          {/* Export Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              {copiedFormat === 'copied' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Script</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDownload('md')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download .md</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownload('txt')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>.txt</span>
            </button>
          </div>
        </div>

        {/* Editor Mode & Review Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Script editor view"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setEditorView('structured')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                editorView === 'structured'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Structured Editor
            </button>
            <button
              type="button"
              onClick={() => setEditorView('manuscript')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                editorView === 'manuscript'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Text Editor
            </button>
          </div>

          {editorView === 'structured' && reviewCount > 0 && (
            <button
              type="button"
              onClick={() => setShowOnlyReview((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                showOnlyReview
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>
                {showOnlyReview ? 'Showing items needing review' : `Filter needs review (${reviewCount})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Main Studio Body */}
      {editorView === 'manuscript' ? (
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <p>
              Edit the complete draft freely below. Source links and{' '}
              <span className="font-mono text-amber-800">[NEEDS REVIEW]</span> markers are included for export.
            </p>
            {isManuscriptDirty && (
              <button
                type="button"
                onClick={() => {
                  setManuscriptText(draftToMarkdown(draft, story));
                  setIsManuscriptDirty(false);
                }}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
              >
                Reset to structured draft
              </button>
            )}
          </div>
          <textarea
            value={manuscriptText}
            onChange={(e) => {
              setManuscriptText(e.target.value);
              setIsManuscriptDirty(true);
            }}
            rows={26}
            aria-label="Full script manuscript editor"
            className="w-full p-4 text-sm font-mono leading-relaxed text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-slate-400 focus:outline-none resize-y"
          />
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {/* Packaging: Video Title & Thumbnail Text */}
          <div className="p-5 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Editable Title & Suggestions */}
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-700">
                    Suggested Video Title (editable)
                  </span>
                  <input
                    type="text"
                    value={draft.selectedTitle}
                    onChange={(e) => {
                      setIsManuscriptDirty(false);
                      onUpdateDraft({ ...draft, selectedTitle: e.target.value });
                    }}
                    className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-slate-400 focus:outline-none"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs text-slate-500">Alternate title options</span>
                  <div className="space-y-1">
                    {draft.suggestedTitles.map((titleOption, index) => {
                      const active = titleOption === draft.selectedTitle;
                      return (
                        <button
                          key={`${index}-${titleOption}`}
                          type="button"
                          onClick={() => {
                            setIsManuscriptDirty(false);
                            onUpdateDraft({ ...draft, selectedTitle: titleOption });
                          }}
                          className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {titleOption}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Thumbnail Text Concepts & Typographic Preview */}
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-slate-700">
                  Thumbnail Text &amp; Staging
                </span>

                {selectedThumb && (
                  <div className="space-y-2.5">
                    {/* Clean minimalist 16:9 typographic preview */}
                    <div className="aspect-video w-full rounded-lg bg-slate-900 text-white p-5 flex flex-col justify-between border border-slate-800">
                      <span className="text-[11px] font-mono text-slate-400">
                        {story.publisher} · {draft.config.language}
                      </span>
                      <input
                        type="text"
                        value={selectedThumb.headlineText}
                        onChange={(e) => {
                          setIsManuscriptDirty(false);
                          onUpdateDraft({
                            ...draft,
                            thumbnailConcepts: draft.thumbnailConcepts.map((c) =>
                              c.id === selectedThumb.id
                                ? { ...c, headlineText: e.target.value }
                                : c
                            ),
                          });
                        }}
                        aria-label="Edit selected thumbnail text"
                        className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white bg-transparent border-b border-transparent hover:border-slate-700 focus:border-red-500 focus:outline-none py-1 w-full"
                      />
                      <p className="text-xs text-slate-300 line-clamp-2">
                        {selectedThumb.visualDirection}
                      </p>
                    </div>

                    {/* Switch among thumbnail concepts */}
                    <div className="grid grid-cols-3 gap-2">
                      {draft.thumbnailConcepts.map((concept, idx) => {
                        const active = concept.id === selectedThumb.id;
                        return (
                          <button
                            key={concept.id}
                            type="button"
                            onClick={() => {
                              setIsManuscriptDirty(false);
                              onUpdateDraft({ ...draft, selectedThumbnailId: concept.id });
                            }}
                            className={`px-2.5 py-2 text-left rounded-lg border text-xs transition-colors cursor-pointer ${
                              active
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <span className="block font-semibold truncate">
                              {concept.headlineText}
                            </span>
                            <span
                              className={`block text-[11px] mt-0.5 ${
                                active ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              Option {idx + 1}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4 Structured Script Sections */}
          {draft.sections.map((section, sectionIndex) => {
            const visibleBeats = showOnlyReview
              ? section.beats.filter((b) => b.verificationStatus === 'needs_review')
              : section.beats;

            if (showOnlyReview && visibleBeats.length === 0) {
              return null;
            }

            const numLabel = String(sectionIndex + 1).padStart(2, '0');

            return (
              <div key={section.id} className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-tight text-slate-900">
                      {numLabel}. {section.title}
                    </h3>
                    {section.deliveryNote && (
                      <p className="text-xs text-slate-500 mt-0.5">{section.deliveryNote}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {section.timingCue}
                    </span>
                    <button
                      type="button"
                      onClick={() => addBeat(section.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer py-1 px-2 rounded hover:bg-slate-100"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add line</span>
                    </button>
                  </div>
                </div>

                {/* Beats paired beside their source link or review marker */}
                <div className="space-y-4">
                  {visibleBeats.map((beat) => {
                    const isNeedsReview = beat.verificationStatus === 'needs_review';
                    const isVerified = beat.verificationStatus === 'verified';

                    return (
                      <div
                        key={beat.id}
                        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_270px] gap-4 items-start"
                      >
                        {/* Spoken Narration Editor */}
                        <div className="space-y-1.5">
                          <textarea
                            value={beat.text}
                            onChange={(e) =>
                              updateBeat(section.id, beat.id, (prev) => ({
                                ...prev,
                                text: e.target.value,
                              }))
                            }
                            rows={Math.max(3, Math.ceil(beat.text.length / 82))}
                            aria-label={`${section.title} script paragraph`}
                            placeholder="Write spoken narration..."
                            className={`w-full p-3.5 text-[15px] leading-relaxed text-slate-900 rounded-lg border transition-colors focus:outline-none resize-y ${
                              isNeedsReview
                                ? 'bg-amber-50/40 border-amber-200 focus:bg-white focus:border-amber-400'
                                : 'bg-slate-50/70 border-slate-200 focus:bg-white focus:border-slate-400'
                            }`}
                          />
                        </div>

                        {/* Adjacent Source Attribution & Review Panel */}
                        <aside
                          aria-label="Claim verification and sources"
                          className={`rounded-lg border p-3.5 text-xs space-y-2.5 ${
                            isNeedsReview
                              ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                              : 'bg-slate-50/70 border-slate-200 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            {isNeedsReview ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Needs review</span>
                              </span>
                            ) : isVerified ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Source-backed</span>
                              </span>
                            ) : (
                              <span className="font-medium text-slate-500">
                                Editorial framing
                              </span>
                            )}

                            {section.beats.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeBeat(section.id, beat.id)}
                                title="Remove paragraph"
                                aria-label="Remove paragraph"
                                className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>

                          {isNeedsReview && (
                            <p className="text-xs leading-relaxed text-amber-900">
                              {beat.reviewNote ||
                                'This statement extends beyond the selected story summary. Verify before recording.'}
                            </p>
                          )}

                          {beat.sources.length > 0 && (
                            <ul className="space-y-1.5">
                              {beat.sources.map((src) => {
                                const validHref = sanitizeHttpUrl(src.url);
                                if (!validHref) return null;
                                return (
                                  <li key={validHref}>
                                    <a
                                      href={validHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-start gap-1.5 font-medium text-slate-800 hover:text-red-700 underline decoration-slate-300 underline-offset-4 leading-snug break-words"
                                    >
                                      <span>{src.label}</span>
                                      <ExternalLink
                                        className="w-3 h-3 shrink-0 mt-0.5"
                                        aria-hidden="true"
                                      />
                                    </a>
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          {/* Creator Verification Toggle */}
                          <div className="pt-1 flex items-center gap-3">
                            {isNeedsReview ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBeat(section.id, beat.id, (prev) => ({
                                    ...prev,
                                    verificationStatus: 'verified',
                                    reviewNote: '',
                                    sources:
                                      prev.sources.length > 0
                                        ? prev.sources
                                        : [
                                            {
                                              label: `${story.publisher} (Reviewed)`,
                                              url: story.sourceUrl,
                                            },
                                          ],
                                  }))
                                }
                                className="inline-flex items-center gap-1 font-semibold text-amber-950 hover:text-emerald-800 underline underline-offset-4 cursor-pointer"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>Mark reviewed</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBeat(section.id, beat.id, (prev) => ({
                                    ...prev,
                                    verificationStatus: 'needs_review',
                                    reviewNote:
                                      'Flagged by creator for fact-checking before recording.',
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-slate-500 hover:text-amber-900 transition-colors cursor-pointer"
                              >
                                <Flag className="w-3 h-3" aria-hidden="true" />
                                <span>Flag for review</span>
                              </button>
                            )}
                          </div>
                        </aside>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Pinned Viewer Question & Pre-Recording Checklist */}
          <div className="p-5 sm:p-6 bg-slate-50/70 space-y-5">
            <div className="space-y-1.5">
              <label className="block space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700">
                  Pinned Comment / Viewer Question (editable)
                </span>
                <input
                  type="text"
                  value={draft.viewerQuestion}
                  onChange={(e) => {
                    setIsManuscriptDirty(false);
                    onUpdateDraft({ ...draft, viewerQuestion: e.target.value });
                  }}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:outline-none"
                />
              </label>
            </div>

            {draft.verificationChecklist.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-700">
                  Pre-Recording Verification Notes
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {draft.verificationChecklist.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
              Drafts only — this workspace prepares editable scripts and does not upload videos or publish to YouTube.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
