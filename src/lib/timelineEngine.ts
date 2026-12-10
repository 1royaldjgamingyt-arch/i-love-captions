import { CaptionSegment, SubtitleTrack } from '../types/caption';
import {
  buildWordsForSegment,
  generateId,
  mergeCaptionSegments,
  syncSegmentTimingEdit,
} from './subtitles';

export const MIN_SEGMENT_DURATION = 0.2;

export const DEFAULT_SUBTITLE_TRACKS: SubtitleTrack[] = [
  {
    id: 'primary',
    type: 'primary',
    name: 'Primary Captions',
    shortName: 'Primary',
    color: '#6366F1', // Electric Indigo
    visible: true,
    locked: false,
    fontScale: 1.0,
  },
  {
    id: 'secondary',
    type: 'secondary',
    name: 'Secondary Captions',
    shortName: 'Secondary',
    color: '#06B6D4', // Cyan
    visible: true,
    locked: false,
    verticalOffsetOverride: 68,
    fontScale: 0.84,
  },
  {
    id: 'translated',
    type: 'translated',
    name: 'Translated Subtitles',
    shortName: 'Translated',
    color: '#10B981', // Emerald
    visible: true,
    locked: false,
    verticalOffsetOverride: 88,
    fontScale: 0.82,
  },
  {
    id: 'overlay',
    type: 'overlay',
    name: 'Text Overlays',
    shortName: 'Overlay',
    color: '#F59E0B', // Amber
    visible: true,
    locked: false,
    verticalOffsetOverride: 16,
    fontScale: 0.9,
  },
];

export function getSegmentTrackId(segment: CaptionSegment): string {
  return segment.trackId || 'primary';
}

export function ensureTracks(tracks?: SubtitleTrack[] | null): SubtitleTrack[] {
  if (!tracks || tracks.length === 0) {
    return DEFAULT_SUBTITLE_TRACKS.map((t) => ({ ...t }));
  }
  const byId = new Map(tracks.map((t) => [t.id, t]));
  return DEFAULT_SUBTITLE_TRACKS.map((def) => {
    const existing = byId.get(def.id);
    return existing ? { ...def, ...existing } : { ...def };
  });
}

export function sortSegments(segments: CaptionSegment[]): CaptionSegment[] {
  return [...segments].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return getSegmentTrackId(a).localeCompare(getSegmentTrackId(b));
  });
}

/**
 * Resolves a non-overlapping [start, end] range on `targetTrackId` so accidental overlapping
 * edits on the same track are cleanly prevented during moves, drops, or edge resizes.
 */
export function resolveNonOverlappingRange(
  segments: CaptionSegment[],
  movingId: string | null,
  targetTrackId: string,
  desiredStart: number,
  desiredEnd: number,
  maxDuration: number,
  mode: 'move' | 'resize-left' | 'resize-right'
): { start: number; end: number } | null {
  const safeMax = Math.max(MIN_SEGMENT_DURATION, maxDuration || 3600);
  const siblings = segments
    .filter((s) => s.id !== movingId && getSegmentTrackId(s) === targetTrackId)
    .sort((a, b) => a.start - b.start);

  if (mode === 'resize-left') {
    const fixedEnd = Math.min(safeMax, Math.max(MIN_SEGMENT_DURATION, desiredEnd));
    let minAllowedStart = 0;
    for (const s of siblings) {
      if (s.end <= fixedEnd + 0.001) {
        minAllowedStart = Math.max(minAllowedStart, s.end);
      }
    }
    const clampedStart = Math.max(
      minAllowedStart,
      Math.min(fixedEnd - MIN_SEGMENT_DURATION, desiredStart)
    );
    return {
      start: Number(clampedStart.toFixed(3)),
      end: Number(fixedEnd.toFixed(3)),
    };
  }

  if (mode === 'resize-right') {
    const fixedStart = Math.max(0, Math.min(safeMax - MIN_SEGMENT_DURATION, desiredStart));
    let maxAllowedEnd = safeMax;
    for (const s of siblings) {
      if (s.start >= fixedStart - 0.001) {
        maxAllowedEnd = Math.min(maxAllowedEnd, s.start);
        break;
      }
    }
    const clampedEnd = Math.min(
      maxAllowedEnd,
      Math.max(fixedStart + MIN_SEGMENT_DURATION, desiredEnd)
    );
    return {
      start: Number(fixedStart.toFixed(3)),
      end: Number(clampedEnd.toFixed(3)),
    };
  }

  // mode === 'move'
  const dur = Math.max(MIN_SEGMENT_DURATION, desiredEnd - desiredStart);
  const clampedDesiredStart = Math.max(0, Math.min(Math.max(0, safeMax - dur), desiredStart));
  const clampedDesiredEnd = Math.min(safeMax, clampedDesiredStart + dur);

  // Fast path: desired range does not overlap any sibling on targetTrackId
  const hasOverlap = siblings.some(
    (s) => clampedDesiredStart < s.end - 0.001 && clampedDesiredEnd > s.start + 0.001
  );
  if (!hasOverlap) {
    return {
      start: Number(clampedDesiredStart.toFixed(3)),
      end: Number(clampedDesiredEnd.toFixed(3)),
    };
  }

  // Build available free gaps on targetTrackId and pick the closest gap that fits `dur`
  const gaps: Array<{ gapStart: number; gapEnd: number }> = [];
  let cursor = 0;
  for (const s of siblings) {
    if (s.start > cursor) {
      gaps.push({ gapStart: cursor, gapEnd: s.start });
    }
    cursor = Math.max(cursor, s.end);
  }
  if (safeMax > cursor) {
    gaps.push({ gapStart: cursor, gapEnd: safeMax });
  }

  let bestCandidate: { start: number; end: number; dist: number } | null = null;
  for (const gap of gaps) {
    const gapSize = gap.gapEnd - gap.gapStart;
    if (gapSize + 0.001 < MIN_SEGMENT_DURATION) continue;

    if (gapSize >= dur) {
      const candidateStart = Math.max(gap.gapStart, Math.min(gap.gapEnd - dur, clampedDesiredStart));
      const dist = Math.abs(candidateStart - clampedDesiredStart);
      if (!bestCandidate || dist < bestCandidate.dist) {
        bestCandidate = { start: candidateStart, end: candidateStart + dur, dist };
      }
    }
  }

  if (bestCandidate) {
    return {
      start: Number(bestCandidate.start.toFixed(3)),
      end: Number(bestCandidate.end.toFixed(3)),
    };
  }

  return null;
}

/**
 * Moves a caption block horizontally (and optionally to a different unlocked track)
 * while preventing accidental overlaps and preserving genuine word timestamps.
 */
export function moveSegmentOnTimeline(
  segments: CaptionSegment[],
  tracks: SubtitleTrack[],
  segmentId: string,
  targetTrackId: string,
  desiredStart: number,
  maxDuration: number
): CaptionSegment[] {
  const seg = segments.find((s) => s.id === segmentId);
  if (!seg) return segments;

  const srcTrack = tracks.find((t) => t.id === getSegmentTrackId(seg));
  const dstTrack = tracks.find((t) => t.id === targetTrackId);
  if (srcTrack?.locked || dstTrack?.locked) {
    return segments;
  }

  const dur = Math.max(MIN_SEGMENT_DURATION, seg.end - seg.start);
  const resolved = resolveNonOverlappingRange(
    segments,
    segmentId,
    targetTrackId,
    desiredStart,
    desiredStart + dur,
    maxDuration,
    'move'
  );
  if (!resolved) return segments;

  const timingPatch = syncSegmentTimingEdit(seg, resolved.start, resolved.end);
  return sortSegments(
    segments.map((s) =>
      s.id === segmentId
        ? {
            ...s,
            ...timingPatch,
            trackId: targetTrackId,
          }
        : s
    )
  );
}

/**
 * Resizes either the start ('left') or end ('right') edge of a caption block
 * without overlapping neighboring captions on the same track.
 */
export function resizeSegmentOnTimeline(
  segments: CaptionSegment[],
  tracks: SubtitleTrack[],
  segmentId: string,
  edge: 'left' | 'right',
  targetTime: number,
  maxDuration: number
): CaptionSegment[] {
  const seg = segments.find((s) => s.id === segmentId);
  if (!seg) return segments;

  const trackId = getSegmentTrackId(seg);
  const track = tracks.find((t) => t.id === trackId);
  if (track?.locked) return segments;

  const resolved = resolveNonOverlappingRange(
    segments,
    segmentId,
    trackId,
    edge === 'left' ? targetTime : seg.start,
    edge === 'right' ? targetTime : seg.end,
    maxDuration,
    edge === 'left' ? 'resize-left' : 'resize-right'
  );
  if (!resolved) return segments;

  const timingPatch = syncSegmentTimingEdit(seg, resolved.start, resolved.end);
  return sortSegments(
    segments.map((s) => (s.id === segmentId ? { ...s, ...timingPatch } : s))
  );
}

/**
 * Duplicates a caption block cleanly into the nearest non-overlapping time slot on the same track
 * (preserving genuine word timestamps shifted by the exact offset).
 */
export function duplicateSegmentOnTimeline(
  segments: CaptionSegment[],
  tracks: SubtitleTrack[],
  segmentId: string,
  maxDuration: number
): { segments: CaptionSegment[]; duplicatedId: string | null } {
  const seg = segments.find((s) => s.id === segmentId);
  if (!seg) return { segments, duplicatedId: null };

  const trackId = getSegmentTrackId(seg);
  const track = tracks.find((t) => t.id === trackId);
  if (track?.locked) return { segments, duplicatedId: null };

  const dur = Math.max(MIN_SEGMENT_DURATION, seg.end - seg.start);
  const desiredStart = seg.end + 0.08;
  const resolved =
    resolveNonOverlappingRange(
      segments,
      null,
      trackId,
      desiredStart,
      desiredStart + dur,
      Math.max(maxDuration, desiredStart + dur),
      'move'
    ) ?? {
      start: Number(desiredStart.toFixed(3)),
      end: Number((desiredStart + dur).toFixed(3)),
    };

  const delta = resolved.start - seg.start;
  const newId = generateId('seg');

  const duplicated: CaptionSegment = {
    ...seg,
    id: newId,
    trackId,
    start: resolved.start,
    end: resolved.end,
    words: seg.hasWordTimestamps
      ? seg.words.map((w) => ({
          ...w,
          id: generateId('w'),
          start: Number(
            Math.max(resolved.start, Math.min(resolved.end - 0.04, w.start + delta)).toFixed(3)
          ),
          end: Number(
            Math.max(resolved.start + 0.04, Math.min(resolved.end, w.end + delta)).toFixed(3)
          ),
        }))
      : buildWordsForSegment(seg.text, resolved.start, resolved.end, seg.words, false).map((w) => ({
          ...w,
          id: generateId('w'),
        })),
  };

  return {
    segments: sortSegments([...segments, duplicated]),
    duplicatedId: newId,
  };
}

/**
 * Creates a new non-overlapping caption segment on the given track near `atTime`.
 */
export function createSegmentOnTrack(
  segments: CaptionSegment[],
  tracks: SubtitleTrack[],
  trackId: string,
  atTime: number,
  maxDuration: number,
  defaultText = 'New caption segment'
): { segments: CaptionSegment[]; createdId: string | null } {
  const track = tracks.find((t) => t.id === trackId);
  if (track?.locked) return { segments, createdId: null };

  const safeMax = Math.max(2.5, maxDuration || atTime + 10);
  const desiredStart = Math.max(0, Number(atTime.toFixed(2)));
  const desiredEnd = Math.min(safeMax, desiredStart + 2.5);

  const resolved =
    resolveNonOverlappingRange(
      segments,
      null,
      trackId,
      desiredStart,
      Math.max(desiredStart + 0.5, desiredEnd),
      safeMax,
      'move'
    ) ?? {
      start: desiredStart,
      end: Math.max(desiredStart + 0.5, desiredEnd),
    };

  const id = generateId('seg');
  const next: CaptionSegment = {
    id,
    trackId,
    start: resolved.start,
    end: resolved.end,
    text: defaultText,
    hasWordTimestamps: false,
    words: buildWordsForSegment(defaultText, resolved.start, resolved.end, undefined, false),
  };

  return {
    segments: sortSegments([...segments, next]),
    createdId: id,
  };
}

/**
 * Merges a segment with the next adjacent segment on the SAME track.
 */
export function mergeSegmentWithNextOnTrack(
  segments: CaptionSegment[],
  tracks: SubtitleTrack[],
  segmentId: string
): CaptionSegment[] {
  const target = segments.find((s) => s.id === segmentId);
  if (!target) return segments;

  const trackId = getSegmentTrackId(target);
  const track = tracks.find((t) => t.id === trackId);
  if (track?.locked) return segments;

  const trackSegments = segments
    .filter((s) => getSegmentTrackId(s) === trackId)
    .sort((a, b) => a.start - b.start);

  const idxInTrack = trackSegments.findIndex((s) => s.id === segmentId);
  if (idxInTrack === -1 || idxInTrack >= trackSegments.length - 1) {
    return segments;
  }

  const nextSeg = trackSegments[idxInTrack + 1];
  const merged = {
    ...mergeCaptionSegments(target, nextSeg),
    trackId,
  };

  return sortSegments(
    segments
      .filter((s) => s.id !== target.id && s.id !== nextSeg.id)
      .concat(merged)
  );
}

/**
 * Finds the previous or next caption segment relative to `currentTime` for transport navigation.
 */
export function findAdjacentSegment(
  segments: CaptionSegment[],
  currentTime: number,
  direction: 'prev' | 'next',
  trackFilter?: string | 'all'
): CaptionSegment | null {
  const filtered = segments
    .filter((s) => !trackFilter || trackFilter === 'all' || getSegmentTrackId(s) === trackFilter)
    .sort((a, b) => a.start - b.start);

  if (filtered.length === 0) return null;

  if (direction === 'next') {
    const next = filtered.find((s) => s.start > currentTime + 0.06);
    return next ?? filtered[filtered.length - 1];
  }

  // direction === 'prev'
  for (let i = filtered.length - 1; i >= 0; i--) {
    if (filtered[i].start < currentTime - 0.15) {
      return filtered[i];
    }
  }
  return filtered[0];
}

/**
 * Returns all active segments on visible tracks at `currentTime` (at most one per track),
 * ordered cleanly for WYSIWYG multi-track rendering in preview & final video export.
 */
export function findActiveSegmentsByTrack(
  segments: CaptionSegment[],
  tracks: SubtitleTrack[],
  currentTime: number
): Array<{ segment: CaptionSegment; track: SubtitleTrack }> {
  const active: Array<{ segment: CaptionSegment; track: SubtitleTrack }> = [];
  for (const track of tracks) {
    if (!track.visible) continue;
    const match = segments.find(
      (s) =>
        getSegmentTrackId(s) === track.id &&
        currentTime >= s.start &&
        currentTime <= s.end
    );
    if (match) {
      active.push({ segment: match, track });
    }
  }
  return active;
}
