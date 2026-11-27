import type { NewsStory, ScriptDraft } from '../types/newsScript.ts';

export function sanitizeHttpUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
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

export function formatDateLabel(dateInput: string): string {
  if (!dateInput) return 'Date unavailable';
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return dateInput;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function getDraftWordCount(draft: ScriptDraft): number {
  let total = 0;
  for (const section of draft.sections) {
    for (const beat of section.beats) {
      total += countWords(beat.text);
    }
  }
  return total;
}

export function estimateSpokenDuration(wordCount: number): string {
  if (wordCount <= 0) return '0 min';
  const totalSeconds = Math.round((wordCount / 145) * 60);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
}

export function draftToMarkdown(draft: ScriptDraft, story: NewsStory): string {
  const selectedThumb =
    draft.thumbnailConcepts.find((c) => c.id === draft.selectedThumbnailId) ??
    draft.thumbnailConcepts[0];

  const lines: string[] = [];
  lines.push(`# ${draft.selectedTitle}`);
  lines.push('');
  lines.push(`> Draft only — review flagged claims before recording or publishing.`);
  if (draft.isBasedOnSample) {
    lines.push(`> Source notice: Generated from a clearly labeled sample story.`);
  }
  lines.push('');
  lines.push('## Packaging');
  lines.push(`- **Selected Title:** ${draft.selectedTitle}`);
  lines.push(`- **Alternate Titles:**`);
  for (const alt of draft.suggestedTitles) {
    if (alt !== draft.selectedTitle) {
      lines.push(`  - ${alt}`);
    }
  }
  if (selectedThumb) {
    lines.push(`- **Thumbnail Text:** ${selectedThumb.headlineText}`);
    lines.push(`- **Visual Direction:** ${selectedThumb.visualDirection}`);
  }
  lines.push(`- **Primary Source:** [${story.publisher} — ${story.headline}](${story.sourceUrl}) (${formatDateLabel(story.publishedAt)})`);
  lines.push(`- **Format:** ${draft.config.length} | **Audience:** ${draft.config.audience} | **Tone:** ${draft.config.tone} | **Language:** ${draft.config.language}`);
  lines.push('');

  draft.sections.forEach((section, index) => {
    const numberPrefix = String(index + 1).padStart(2, '0');
    lines.push(`## ${numberPrefix}. ${section.title} (${section.timingCue})`);
    if (section.deliveryNote) {
      lines.push(`*Delivery note: ${section.deliveryNote}*`);
    }
    lines.push('');

    for (const beat of section.beats) {
      const sourceText =
        beat.sources.length > 0
          ? ` — Sources: ${beat.sources.map((s) => `[${s.label}](${s.url})`).join(', ')}`
          : '';

      if (beat.verificationStatus === 'needs_review') {
        const note = beat.reviewNote ? ` (${beat.reviewNote})` : '';
        lines.push(`${beat.text} **[NEEDS REVIEW${note}]**${sourceText}`);
      } else {
        lines.push(`${beat.text}${sourceText}`);
      }
      lines.push('');
    }
  });

  if (draft.viewerQuestion) {
    lines.push('## Pinned Comment / Viewer Question');
    lines.push(draft.viewerQuestion);
    lines.push('');
  }

  if (draft.verificationChecklist.length > 0) {
    lines.push('## Pre-Recording Verification Checklist');
    for (const item of draft.verificationChecklist) {
      lines.push(`- [ ] ${item}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function draftToPlainText(draft: ScriptDraft, story: NewsStory): string {
  const selectedThumb =
    draft.thumbnailConcepts.find((c) => c.id === draft.selectedThumbnailId) ??
    draft.thumbnailConcepts[0];

  const lines: string[] = [];
  lines.push(draft.selectedTitle.toUpperCase());
  lines.push('='.repeat(Math.min(draft.selectedTitle.length, 72)));
  lines.push('DRAFT ONLY — Review any [NEEDS REVIEW] items before recording.');
  if (draft.isBasedOnSample) {
    lines.push('NOTE: Draft generated from a sample story.');
  }
  lines.push('');
  if (selectedThumb) {
    lines.push(`Thumbnail Text: ${selectedThumb.headlineText}`);
    lines.push(`Visual Direction: ${selectedThumb.visualDirection}`);
  }
  lines.push(`Primary Source: ${story.publisher} (${formatDateLabel(story.publishedAt)}) - ${story.sourceUrl}`);
  lines.push('');

  draft.sections.forEach((section, index) => {
    const numberPrefix = String(index + 1).padStart(2, '0');
    lines.push(`${numberPrefix}. ${section.title} [${section.timingCue}]`);
    if (section.deliveryNote) {
      lines.push(`(Note: ${section.deliveryNote})`);
    }
    lines.push('');
    for (const beat of section.beats) {
      const tag =
        beat.verificationStatus === 'needs_review'
          ? ` [NEEDS REVIEW: ${beat.reviewNote || 'Verify against primary source'}]`
          : '';
      const refs =
        beat.sources.length > 0
          ? `\n  Sources: ${beat.sources.map((s) => `${s.label} (${s.url})`).join(' | ')}`
          : '';
      lines.push(`${beat.text}${tag}${refs}`);
      lines.push('');
    }
  });

  if (draft.viewerQuestion) {
    lines.push('VIEWER QUESTION');
    lines.push(draft.viewerQuestion);
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}
