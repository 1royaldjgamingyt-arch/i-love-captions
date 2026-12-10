import { CaptionSegment, CaptionWord } from '../types/caption';

export function generateId(prefix = 'cap'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

/**
 * Builds synchronized word objects for a caption segment.
 * STRICT RULE: Never invents fake per-word timestamps from sentence-level timestamps.
 * - When `preserveWordTimestamps` is true and token count matches `existingWords`,
 *   authentic Whisper word timestamps are preserved and clamped inside [start, end].
 * - Otherwise every word inherits the honest segment bounds [start, end].
 */
export function buildWordsForSegment(
  text: string,
  start: number,
  end: number,
  existingWords?: CaptionWord[],
  preserveWordTimestamps = false
): CaptionWord[] {
  const cleanTokens = text.trim().split(/\s+/).filter(Boolean);
  if (cleanTokens.length === 0) return [];

  const safeStart = Number(Math.max(0, start).toFixed(3));
  const safeEnd = Number(Math.max(safeStart + 0.1, end).toFixed(3));

  const canKeepRealTiming =
    preserveWordTimestamps &&
    Array.isArray(existingWords) &&
    existingWords.length === cleanTokens.length;

  return cleanTokens.map((token, idx) => {
    const prev = existingWords?.[idx];
    const preserveCustom = prev && prev.text.toLowerCase() === token.toLowerCase();

    if (canKeepRealTiming && prev) {
      const clampedStart = Number(Math.max(safeStart, Math.min(safeEnd - 0.05, prev.start)).toFixed(3));
      const clampedEnd = Number(Math.max(clampedStart + 0.05, Math.min(safeEnd, prev.end)).toFixed(3));
      return {
        id: prev.id ?? generateId('w'),
        text: token,
        start: clampedStart,
        end: clampedEnd,
        customColor: prev.customColor,
        emphasized: prev.emphasized,
      };
    }

    return {
      id: prev?.id ?? generateId('w'),
      text: token,
      start: safeStart,
      end: safeEnd,
      customColor: preserveCustom ? prev.customColor : undefined,
      emphasized: preserveCustom ? prev.emphasized : undefined,
    };
  });
}

/**
 * Synchronizes a segment after editing its full sentence text.
 * Preserves authentic word timestamps if token count is unchanged; otherwise marks
 * `hasWordTimestamps: false` rather than fabricating word timings.
 */
export function syncSegmentTextEdit(
  segment: CaptionSegment,
  nextText: string
): Partial<CaptionSegment> {
  const cleanTokens = nextText.trim().split(/\s+/).filter(Boolean);
  const keepWordTiming =
    segment.hasWordTimestamps === true &&
    segment.words.length > 0 &&
    cleanTokens.length === segment.words.length;

  return {
    text: nextText,
    hasWordTimestamps: keepWordTiming,
    words: buildWordsForSegment(nextText, segment.start, segment.end, segment.words, keepWordTiming),
  };
}

/**
 * Synchronizes a segment after adjusting its start or end timestamp.
 * Shifts genuine word timestamps cleanly if duration is preserved, or clamps them within the
 * new bounds without inventing new timestamps.
 */
export function syncSegmentTimingEdit(
  segment: CaptionSegment,
  nextStart: number,
  nextEnd: number
): Partial<CaptionSegment> {
  const safeStart = Number(Math.max(0, nextStart).toFixed(3));
  const safeEnd = Number(Math.max(safeStart + 0.1, nextEnd).toFixed(3));

  if (segment.hasWordTimestamps && segment.words.length > 0) {
    const oldDur = Math.max(0.05, segment.end - segment.start);
    const newDur = Math.max(0.1, safeEnd - safeStart);
    const startDelta = safeStart - segment.start;
    const isPureShift = Math.abs(newDur - oldDur) < 0.02;

    const updatedWords = segment.words.map((w) => {
      const shiftedStart = isPureShift ? w.start + startDelta : w.start;
      const shiftedEnd = isPureShift ? w.end + startDelta : w.end;
      const clampedStart = Number(
        Math.max(safeStart, Math.min(safeEnd - 0.05, shiftedStart)).toFixed(3)
      );
      const clampedEnd = Number(
        Math.max(clampedStart + 0.05, Math.min(safeEnd, shiftedEnd)).toFixed(3)
      );
      return {
        ...w,
        start: clampedStart,
        end: clampedEnd,
      };
    });

    return {
      start: safeStart,
      end: safeEnd,
      words: updatedWords,
      hasWordTimestamps: true,
    };
  }

  return {
    start: safeStart,
    end: safeEnd,
    hasWordTimestamps: false,
    words: buildWordsForSegment(segment.text, safeStart, safeEnd, segment.words, false),
  };
}

/**
 * Edits an individual word's text, timing, color, or emphasis and automatically
 * synchronizes the parent segment's text and time range.
 */
export function updateWordInSegment(
  segment: CaptionSegment,
  wordId: string,
  patch: {
    text?: string;
    start?: number;
    end?: number;
    customColor?: string;
    emphasized?: boolean;
  }
): CaptionSegment {
  const idx = segment.words.findIndex((w) => w.id === wordId);
  if (idx === -1) return segment;

  const updatedWords = segment.words.map((w, i) => {
    if (i !== idx) return w;
    const nextText = typeof patch.text === 'string' ? patch.text : w.text;
    const nextStart =
      typeof patch.start === 'number' && Number.isFinite(patch.start)
        ? Number(Math.max(0, patch.start).toFixed(3))
        : w.start;
    const nextEnd =
      typeof patch.end === 'number' && Number.isFinite(patch.end)
        ? Number(Math.max(nextStart + 0.05, patch.end).toFixed(3))
        : Math.max(nextStart + 0.05, w.end);

    return {
      ...w,
      text: nextText,
      start: nextStart,
      end: Number(nextEnd.toFixed(3)),
      customColor: 'customColor' in patch ? patch.customColor : w.customColor,
      emphasized: 'emphasized' in patch ? patch.emphasized : w.emphasized,
    };
  });

  // Remove completely empty words only if other words remain
  const nonEmptyWords =
    updatedWords.filter((w) => w.text.trim().length > 0).length > 0
      ? updatedWords.filter((w) => w.text.trim().length > 0)
      : updatedWords;

  const syncedText = nonEmptyWords
    .map((w) => w.text.trim())
    .filter(Boolean)
    .join(' ');

  let nextSegStart = segment.start;
  let nextSegEnd = segment.end;

  if (segment.hasWordTimestamps && nonEmptyWords.length > 0) {
    // Keep segment bounds encompassing all edited word timestamps
    const minWordStart = Math.min(...nonEmptyWords.map((w) => w.start));
    const maxWordEnd = Math.max(...nonEmptyWords.map((w) => w.end));
    nextSegStart = Number(Math.min(segment.start, minWordStart).toFixed(3));
    nextSegEnd = Number(Math.max(segment.end, maxWordEnd, nextSegStart + 0.1).toFixed(3));
  }

  return {
    ...segment,
    start: nextSegStart,
    end: nextSegEnd,
    text: syncedText,
    words: nonEmptyWords,
  };
}

/**
 * Splits a single caption segment into two cleanly synchronized segments.
 * - Preserves authentic word-level timestamps when `segment.hasWordTimestamps` is true.
 * - Never invents word-level timestamps when splitting sentence-timed segments.
 */
export function splitCaptionSegment(
  segment: CaptionSegment,
  options?: { splitWordIndex?: number; playheadTime?: number }
): [CaptionSegment, CaptionSegment] | null {
  const words =
    segment.words.length > 0
      ? segment.words
      : buildWordsForSegment(segment.text, segment.start, segment.end, undefined, false);

  if (words.length < 2) {
    return null;
  }

  let splitIdx = Math.floor(words.length / 2);

  if (
    typeof options?.splitWordIndex === 'number' &&
    options.splitWordIndex >= 1 &&
    options.splitWordIndex < words.length
  ) {
    splitIdx = options.splitWordIndex;
  } else if (
    segment.hasWordTimestamps &&
    typeof options?.playheadTime === 'number' &&
    options.playheadTime > segment.start &&
    options.playheadTime < segment.end
  ) {
    const foundIdx = words.findIndex((w) => w.start >= options.playheadTime!);
    if (foundIdx >= 1 && foundIdx < words.length) {
      splitIdx = foundIdx;
    }
  }

  const firstWords = words.slice(0, splitIdx);
  const secondWords = words.slice(splitIdx);
  const firstText = firstWords.map((w) => w.text).join(' ').trim();
  const secondText = secondWords.map((w) => w.text).join(' ').trim();

  if (!firstText || !secondText) return null;

  if (segment.hasWordTimestamps) {
    const firstStart = Number(Math.min(segment.start, firstWords[0].start).toFixed(3));
    const firstEnd = Number(
      Math.max(firstStart + 0.08, firstWords[firstWords.length - 1].end).toFixed(3)
    );
    const secondStart = Number(Math.max(firstEnd, secondWords[0].start).toFixed(3));
    const secondEnd = Number(
      Math.max(secondStart + 0.08, segment.end, secondWords[secondWords.length - 1].end).toFixed(3)
    );

    const segA: CaptionSegment = {
      id: segment.id,
      trackId: segment.trackId,
      start: firstStart,
      end: firstEnd,
      text: firstText,
      hasWordTimestamps: true,
      words: firstWords.map((w) => ({
        ...w,
        start: Number(Math.max(firstStart, Math.min(firstEnd - 0.04, w.start)).toFixed(3)),
        end: Number(Math.max(firstStart + 0.04, Math.min(firstEnd, w.end)).toFixed(3)),
      })),
    };

    const segB: CaptionSegment = {
      id: generateId('seg'),
      trackId: segment.trackId,
      start: secondStart,
      end: secondEnd,
      text: secondText,
      hasWordTimestamps: true,
      words: secondWords.map((w) => ({
        ...w,
        id: generateId('w'),
        start: Number(Math.max(secondStart, Math.min(secondEnd - 0.04, w.start)).toFixed(3)),
        end: Number(Math.max(secondStart + 0.04, Math.min(secondEnd, w.end)).toFixed(3)),
      })),
    };

    return [segA, segB];
  }

  // Sentence-timed split: divide segment boundary cleanly (using playhead if inside segment,
  // else proportional by text length) while keeping hasWordTimestamps: false!
  const dur = Math.max(0.2, segment.end - segment.start);
  let splitTime: number;
  if (
    typeof options?.playheadTime === 'number' &&
    options.playheadTime > segment.start + 0.1 &&
    options.playheadTime < segment.end - 0.1
  ) {
    splitTime = Number(options.playheadTime.toFixed(3));
  } else {
    const ratio = firstText.length / Math.max(1, firstText.length + secondText.length);
    splitTime = Number((segment.start + dur * Math.max(0.2, Math.min(0.8, ratio))).toFixed(3));
  }

  const segA: CaptionSegment = {
    id: segment.id,
    trackId: segment.trackId,
    start: Number(segment.start.toFixed(3)),
    end: splitTime,
    text: firstText,
    hasWordTimestamps: false,
    words: firstWords.map((w) => ({
      ...w,
      start: Number(segment.start.toFixed(3)),
      end: splitTime,
    })),
  };

  const segB: CaptionSegment = {
    id: generateId('seg'),
    trackId: segment.trackId,
    start: splitTime,
    end: Number(Math.max(splitTime + 0.1, segment.end).toFixed(3)),
    text: secondText,
    hasWordTimestamps: false,
    words: secondWords.map((w) => ({
      ...w,
      id: generateId('w'),
      start: splitTime,
      end: Number(Math.max(splitTime + 0.1, segment.end).toFixed(3)),
    })),
  };

  return [segA, segB];
}

/**
 * Merges two adjacent caption segments into a single synchronized segment.
 * Preserves `hasWordTimestamps: true` only when BOTH source segments have genuine word timing.
 */
export function mergeCaptionSegments(
  first: CaptionSegment,
  second: CaptionSegment
): CaptionSegment {
  const [a, b] = first.start <= second.start ? [first, second] : [second, first];
  const mergedStart = Number(a.start.toFixed(3));
  const mergedEnd = Number(Math.max(a.end, b.end, mergedStart + 0.1).toFixed(3));
  const mergedText = `${a.text.trim()} ${b.text.trim()}`.replace(/\s+/g, ' ').trim();

  const bothWordTimed =
    a.hasWordTimestamps === true &&
    b.hasWordTimestamps === true &&
    a.words.length > 0 &&
    b.words.length > 0;

  if (bothWordTimed) {
    const aLastEnd = a.words[a.words.length - 1].end;
    const normalizedBWords = b.words.map((w) => {
      const wStart = Number(Math.max(aLastEnd, w.start).toFixed(3));
      const wEnd = Number(Math.max(wStart + 0.05, Math.min(mergedEnd, w.end)).toFixed(3));
      return { ...w, start: wStart, end: wEnd };
    });

    return {
      id: a.id,
      trackId: a.trackId,
      start: mergedStart,
      end: mergedEnd,
      text: mergedText,
      hasWordTimestamps: true,
      words: [...a.words, ...normalizedBWords],
    };
  }

  const combinedWords = [...a.words, ...b.words].map((w) => ({
    ...w,
    start: mergedStart,
    end: mergedEnd,
  }));

  return {
    id: a.id,
    trackId: a.trackId,
    start: mergedStart,
    end: mergedEnd,
    text: mergedText,
    hasWordTimestamps: false,
    words:
      combinedWords.length > 0
        ? combinedWords
        : buildWordsForSegment(mergedText, mergedStart, mergedEnd, undefined, false),
  };
}

export function formatTimecode(seconds: number, separator: ',' | '.' = ','): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(clamped * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const mmm = String(ms).padStart(3, '0');

  return `${hh}:${mm}:${ss}${separator}${mmm}`;
}

export function formatShortTime(seconds: number): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function parseTimecode(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || cleaned.startsWith('-')) return 0;
  const parts = cleaned.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  let total = 0;
  if (parts.length === 3) {
    total = parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    total = parts[0] * 60 + parts[1];
  } else {
    total = parts[0] || 0;
  }
  return Number.isFinite(total) ? Math.max(0, total) : 0;
}

export function exportToSRT(segments: CaptionSegment[]): string {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  return sorted
    .map((seg, idx) => {
      const startStr = formatTimecode(seg.start, ',');
      const endStr = formatTimecode(seg.end, ',');
      return `${idx + 1}\n${startStr} --> ${endStr}\n${seg.text.trim()}`;
    })
    .join('\n\n')
    .concat('\n');
}

export function exportToVTT(segments: CaptionSegment[]): string {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const body = sorted
    .map((seg) => {
      const startStr = formatTimecode(seg.start, '.');
      const endStr = formatTimecode(seg.end, '.');
      return `${startStr} --> ${endStr}\n${seg.text.trim()}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}

export function exportToTXT(segments: CaptionSegment[]): string {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  return sorted.map((seg) => seg.text.trim()).join('\n');
}

export function parseSubtitleFile(content: string): CaptionSegment[] {
  const normalized = content
    .replace(/^\uFEFF/, '') // Strip BOM
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!normalized) return [];

  // Remove WEBVTT header and optional NOTE / STYLE / REGION blocks
  const withoutHeader = normalized
    .replace(/^WEBVTT[^\n]*\n*/i, '')
    .replace(/^NOTE[\s\S]*?(?=\n\n|$)/gm, '')
    .replace(/^STYLE[\s\S]*?(?=\n\n|$)/gm, '')
    .replace(/^REGION[\s\S]*?(?=\n\n|$)/gm, '')
    .trim();

  const blocks = withoutHeader.split(/\n{2,}/);
  const segments: CaptionSegment[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    // Locate timestamp line containing -->
    const arrowIdx = lines.findIndex((line) => line.includes('-->'));
    if (arrowIdx === -1) continue;

    const timeLine = lines[arrowIdx];
    const [rawStart, rawEndRest] = timeLine.split('-->');
    if (!rawStart || !rawEndRest) continue;

    // Strip VTT cue settings after end timecode (e.g., align:start position:0%)
    const rawEnd = rawEndRest.trim().split(/\s+/)[0];
    const start = parseTimecode(rawStart);
    const end = Math.max(start + 0.1, parseTimecode(rawEnd));

    const textLines = lines
      .slice(arrowIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '') // Strip inline VTT/HTML styling tags safely
      .replace(/\s+/g, ' ')
      .trim();

    if (!textLines) continue;

    segments.push({
      id: generateId('seg'),
      start,
      end,
      text: textLines,
      hasWordTimestamps: false,
      words: buildWordsForSegment(textLines, start, end, undefined, false),
    });
  }

  return segments.sort((a, b) => a.start - b.start);
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
