import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Magnet,
  Maximize,
  Merge,
  Pencil,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AudioSettings, CaptionSegment, CaptionStyle, SubtitleTrack } from '../../types/caption';
import { formatShortTime } from '../../lib/subtitles';
import { getSegmentTrackId } from '../../lib/timelineEngine';
import { applyTextCase, resolveSafeFontStack } from '../../lib/fontManager';
import { isApplePlatform } from '../../lib/historyManager';
import {
  formatBindingLabel,
  formatShortcutTooltip,
  getDefaultShortcutBindings,
  ShortcutBindingMap,
} from '../../lib/keyboardShortcuts';
import {
  computeEffectiveGainAtTime,
  DEFAULT_AUDIO_SETTINGS,
  resolveEffectiveFades,
} from '../../lib/audioProcessor';
import { WaveformData } from '../../lib/waveformGenerator';

export interface TimelineBarHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  startInlineEdit: (segmentId: string) => boolean;
  cancelInlineEdit: () => boolean;
  isInlineEditing: () => boolean;
  scrollSegmentIntoView: (segmentId: string) => void;
  focusTimeline: () => void;
}

interface TimelineBarProps {
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  segments: CaptionSegment[];
  tracks: SubtitleTrack[];
  captionStyle?: CaptionStyle;
  activeTrackId: string;
  selectedSegmentId: string | null;
  selectedSegmentIds?: string[];
  shortcutBindings?: ShortcutBindingMap;
  onTimelineFocusChange?: (hasFocus: boolean) => void;
  onClearMultiSelection?: () => void;
  onDeleteSelectedSegments?: () => void;
  waveform: WaveformData;
  audioSettings?: AudioSettings;
  sourceHasAudio?: boolean;
  onToggleMuteAudio?: () => void;
  onOpenAudioPanel?: () => void;
  canUndo: boolean;
  canRedo: boolean;
  nextUndoLabel?: string | null;
  nextRedoLabel?: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onSeek: (time: number) => void;
  onSelectSegment: (id: string | null) => void;
  onSelectTrack: (trackId: string) => void;
  onToggleTrackVisibility: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
  onAddSegment: (trackId?: string) => void;
  onSplitSegment: (segmentId: string) => void;
  onMergeSegment: (segmentId: string) => void;
  onDuplicateSegment: (segmentId: string) => void;
  onDeleteSegment: (segmentId: string) => void;
  onEditSegmentText: (segmentId: string, nextText: string) => void;
  onBeginTimelineDrag: (label?: string) => void;
  onMoveSegmentTransient: (segmentId: string, targetTrackId: string, desiredStart: number) => void;
  onResizeSegmentTransient: (segmentId: string, edge: 'left' | 'right', targetTime: number) => void;
  onEndTimelineDrag: () => void;
}

const RULER_HEIGHT = 26;
const WAVEFORM_HEIGHT = 42;
const TRACK_ROW_HEIGHT = 38;
const MIN_ZOOM = 1;
const MAX_ZOOM = 16;

type DragMode =
  | {
      kind: 'scrub';
      pointerId: number;
    }
  | {
      kind: 'move';
      pointerId: number;
      segmentId: string;
      originClientX: number;
      originClientY: number;
      initialStart: number;
      initialTrackIdx: number;
      duration: number;
    }
  | {
      kind: 'resize-left' | 'resize-right';
      pointerId: number;
      segmentId: string;
      originClientX: number;
      initialEdgeTime: number;
    };

function chooseTickStep(pxPerSec: number): number {
  const candidates = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  const minPxSpacing = 74;
  for (const step of candidates) {
    if (step * pxPerSec >= minPxSpacing) return step;
  }
  return 600;
}

export const TimelineBar = forwardRef<TimelineBarHandle, TimelineBarProps>(function TimelineBar(
  {
    duration,
    currentTime,
    isPlaying,
    segments,
    tracks,
    captionStyle,
    activeTrackId,
    selectedSegmentId,
    selectedSegmentIds = [],
    shortcutBindings,
    onTimelineFocusChange,
    onClearMultiSelection,
    onDeleteSelectedSegments,
    waveform,
    audioSettings = DEFAULT_AUDIO_SETTINGS,
    sourceHasAudio,
    onToggleMuteAudio,
    onOpenAudioPanel,
    canUndo,
    canRedo,
    nextUndoLabel = null,
    nextRedoLabel = null,
    onUndo,
    onRedo,
    onSeek,
    onSelectSegment,
    onSelectTrack,
    onToggleTrackVisibility,
    onToggleTrackLock,
    onAddSegment,
    onSplitSegment,
    onMergeSegment,
    onDuplicateSegment,
    onDeleteSegment,
    onEditSegmentText,
    onBeginTimelineDrag,
    onMoveSegmentTransient,
    onResizeSegmentTransient,
    onEndTimelineDrag,
  },
  ref
) {
  const safeDuration = Math.max(1, duration || 1);
  const isMac = useMemo(() => isApplePlatform(), []);
  const platform: 'mac' | 'win' = isMac ? 'mac' : 'win';
  const activeBindings = useMemo(
    () => shortcutBindings ?? getDefaultShortcutBindings(),
    [shortcutBindings]
  );
  const undoKey = formatBindingLabel(activeBindings.undo, platform);
  const redoKey = formatBindingLabel(activeBindings.redo, platform);
  const undoTooltip = nextUndoLabel ? `Undo: ${nextUndoLabel} (${undoKey})` : `Undo (${undoKey})`;
  const redoTooltip = nextRedoLabel ? `Redo: ${nextRedoLabel} (${redoKey})` : `Redo (${redoKey})`;
  const splitTooltip = formatShortcutTooltip(
    'Split selected caption at playhead',
    activeBindings.splitCaption,
    platform
  );
  const mergeTooltip = formatShortcutTooltip(
    'Merge selected caption with next on track',
    activeBindings.mergeCaption,
    platform
  );
  const duplicateTooltip = formatShortcutTooltip(
    'Duplicate selected caption',
    activeBindings.duplicateCaption,
    platform
  );
  const editTooltip = formatShortcutTooltip(
    'Edit selected caption text directly on timeline',
    activeBindings.editCaption,
    platform
  );
  const deleteTooltip = formatShortcutTooltip(
    selectedSegmentIds.length > 1
      ? `Delete ${selectedSegmentIds.length} selected captions`
      : 'Delete selected caption',
    activeBindings.deleteCaption,
    platform
  );
  const zoomInTooltip = formatShortcutTooltip('Zoom in timeline', activeBindings.zoomIn, platform);
  const zoomOutTooltip = formatShortcutTooltip('Zoom out timeline', activeBindings.zoomOut, platform);

  const [collapsed, setCollapsed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(800);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [dragState, setDragState] = useState<DragMode | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineEditValue, setInlineEditValue] = useState('');
  const [isTimelineFocused, setIsTimelineFocused] = useState(false);

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const selectedIdSet = useMemo(() => {
    const set = new Set<string>(selectedSegmentIds);
    if (selectedSegmentId) set.add(selectedSegmentId);
    return set;
  }, [selectedSegmentId, selectedSegmentIds]);
  const multiSelectedCount = selectedSegmentIds.length > 1 ? selectedSegmentIds.length : 0;

  // Measure horizontal scroll viewport width cleanly via ResizeObserver
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setViewportWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [collapsed]);

  const timelineWidth = useMemo(
    () => Math.max(viewportWidth, Math.round(viewportWidth * zoom)),
    [viewportWidth, zoom]
  );
  const pxPerSec = timelineWidth / safeDuration;

  const selectedSegment = useMemo(
    () => segments.find((s) => s.id === selectedSegmentId) ?? null,
    [segments, selectedSegmentId]
  );

  const selectedTrackLocked = useMemo(() => {
    if (!selectedSegment) return false;
    const tr = tracks.find((t) => t.id === getSegmentTrackId(selectedSegment));
    return Boolean(tr?.locked);
  }, [selectedSegment, tracks]);

  const canMergeSelected = useMemo(() => {
    if (!selectedSegment || selectedTrackLocked) return false;
    const tid = getSegmentTrackId(selectedSegment);
    const trackSegs = segments
      .filter((s) => getSegmentTrackId(s) === tid)
      .sort((a, b) => a.start - b.start);
    const idx = trackSegs.findIndex((s) => s.id === selectedSegment.id);
    return idx !== -1 && idx < trackSegs.length - 1;
  }, [selectedSegment, selectedTrackLocked, segments]);

  const canSplitSelected = Boolean(
    selectedSegment && !selectedTrackLocked && selectedSegment.words.length >= 2
  );

  // Keep playhead visible during playback when zoomed in
  useEffect(() => {
    if (!isPlaying || zoom <= 1.01) return;
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const playheadX = currentTime * pxPerSec;
    const viewStart = scroller.scrollLeft;
    const viewEnd = viewStart + scroller.clientWidth;
    if (playheadX > viewEnd - 48 || playheadX < viewStart) {
      scroller.scrollLeft = Math.max(0, playheadX - scroller.clientWidth * 0.25);
    }
  }, [currentTime, isPlaying, pxPerSec, zoom]);

  // Draw virtualized high-DPI audio waveform strictly for the visible horizontal window
  useEffect(() => {
    if (collapsed) return;
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;

    const drawWidth = Math.max(1, Math.floor(viewportWidth));
    const drawHeight = WAVEFORM_HEIGHT;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    if (canvas.width !== Math.round(drawWidth * dpr) || canvas.height !== Math.round(drawHeight * dpr)) {
      canvas.width = Math.round(drawWidth * dpr);
      canvas.height = Math.round(drawHeight * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, drawWidth, drawHeight);

    // Subtle centerline
    const midY = drawHeight / 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(0, midY - 0.5, drawWidth, 1);

    const peaks = waveform.peaks;
    const audioMutedOrOff =
      sourceHasAudio === false ||
      !audioSettings.originalAudioEnabled ||
      audioSettings.muted ||
      audioSettings.volume <= 0;
    const { fadeIn, fadeOut, fadeOutStart } = resolveEffectiveFades(audioSettings, safeDuration);

    if (peaks && peaks.length > 0 && (waveform.status === 'ready' || waveform.status === 'generating')) {
      const barStep = 3; // 2px bar + 1px gap
      const playheadX = currentTime * pxPerSec;

      for (let localX = 0; localX < drawWidth; localX += barStep) {
        const worldX = scrollLeft + localX;
        const ratio = worldX / Math.max(1, timelineWidth);
        if (ratio < 0 || ratio > 1) continue;

        const binStart = Math.floor(ratio * peaks.length);
        const binEnd = Math.min(
          peaks.length,
          Math.max(binStart + 1, Math.ceil(((worldX + barStep) / Math.max(1, timelineWidth)) * peaks.length))
        );

        let amp = 0;
        for (let b = binStart; b < binEnd; b++) {
          if (peaks[b] > amp) amp = peaks[b];
        }

        const timeAtBar = ratio * safeDuration;
        const gainAtBar = audioMutedOrOff
          ? 0.25
          : computeEffectiveGainAtTime(timeAtBar, safeDuration, audioSettings);
        const visualAmp = Math.min(1, amp * Math.min(1.65, gainAtBar));
        const barH = Math.max(2, visualAmp * (drawHeight - 8));
        const isPlayed = worldX <= playheadX;

        if (audioMutedOrOff) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        } else if (gainAtBar > 1.05 && amp * gainAtBar > 0.92) {
          ctx.fillStyle = isPlayed ? 'rgba(251, 191, 36, 0.9)' : 'rgba(251, 191, 36, 0.5)';
        } else {
          ctx.fillStyle = isPlayed ? 'rgba(129, 140, 248, 0.88)' : 'rgba(99, 102, 241, 0.42)';
        }
        ctx.fillRect(localX, midY - barH / 2, 2, barH);
      }
    }

    // Visual Fade-In and Fade-Out transition envelope overlays directly on the audio timeline
    if (!audioMutedOrOff) {
      if (audioSettings.fadeInEnabled && fadeIn > 0.05) {
        const fadeEndLocalX = fadeIn * pxPerSec - scrollLeft;
        const fadeStartLocalX = -scrollLeft;
        if (fadeEndLocalX > 0 && fadeStartLocalX < drawWidth) {
          ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
          ctx.beginPath();
          ctx.moveTo(fadeStartLocalX, 0);
          ctx.lineTo(fadeEndLocalX, 0);
          ctx.lineTo(fadeStartLocalX, drawHeight);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(165, 180, 252, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fadeStartLocalX, drawHeight - 2);
          ctx.lineTo(fadeEndLocalX, 2);
          ctx.stroke();
        }
      }

      if (audioSettings.fadeOutEnabled && fadeOut > 0.05) {
        const fadeStartLocalX = fadeOutStart * pxPerSec - scrollLeft;
        const fadeEndLocalX = safeDuration * pxPerSec - scrollLeft;
        if (fadeEndLocalX > 0 && fadeStartLocalX < drawWidth) {
          ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
          ctx.beginPath();
          ctx.moveTo(fadeStartLocalX, 0);
          ctx.lineTo(fadeEndLocalX, 0);
          ctx.lineTo(fadeEndLocalX, drawHeight);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(165, 180, 252, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fadeStartLocalX, 2);
          ctx.lineTo(fadeEndLocalX, drawHeight - 2);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }, [
    audioSettings,
    collapsed,
    currentTime,
    pxPerSec,
    safeDuration,
    scrollLeft,
    sourceHasAudio,
    timelineWidth,
    viewportWidth,
    waveform,
  ]);

  // Snap helper: snaps candidate time to playhead or nearby clip edges within 10px tolerance
  const applySnap = useCallback(
    (rawTime: number, excludeSegmentId: string): number => {
      if (!snapEnabled) return Math.max(0, Math.min(safeDuration, rawTime));
      const snapThresholdSec = Math.min(0.25, 10 / Math.max(1, pxPerSec));

      let bestTime = rawTime;
      let bestDist = snapThresholdSec;

      const dPlayhead = Math.abs(rawTime - currentTime);
      if (dPlayhead < bestDist) {
        bestDist = dPlayhead;
        bestTime = currentTime;
      }

      for (const seg of segments) {
        if (seg.id === excludeSegmentId) continue;
        const dStart = Math.abs(rawTime - seg.start);
        if (dStart < bestDist) {
          bestDist = dStart;
          bestTime = seg.start;
        }
        const dEnd = Math.abs(rawTime - seg.end);
        if (dEnd < bestDist) {
          bestDist = dEnd;
          bestTime = seg.end;
        }
      }

      return Math.max(0, Math.min(safeDuration, Number(bestTime.toFixed(3))));
    },
    [currentTime, pxPerSec, safeDuration, segments, snapEnabled]
  );

  const clientXToTime = useCallback(
    (clientX: number): number => {
      const scroller = scrollContainerRef.current;
      if (!scroller) return 0;
      const rect = scroller.getBoundingClientRect();
      const xInTimeline = clientX - rect.left + scroller.scrollLeft;
      return Math.max(0, Math.min(safeDuration, xInTimeline / Math.max(1, pxPerSec)));
    },
    [pxPerSec, safeDuration]
  );

  // Global pointer move & up listeners while dragging/resizing/scrubbing
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;

      if (dragState.kind === 'scrub') {
        onSeek(clientXToTime(e.clientX));
        return;
      }

      const deltaSec = (e.clientX - dragState.originClientX) / Math.max(1, pxPerSec);

      if (dragState.kind === 'move') {
        const rawStart = Math.max(0, Math.min(safeDuration - dragState.duration, dragState.initialStart + deltaSec));
        const snappedStart = applySnap(rawStart, dragState.segmentId);
        const rowDelta = Math.round((e.clientY - dragState.originClientY) / TRACK_ROW_HEIGHT);
        const targetTrackIdx = Math.max(
          0,
          Math.min(tracks.length - 1, dragState.initialTrackIdx + rowDelta)
        );
        const targetTrackId = tracks[targetTrackIdx]?.id ?? 'primary';
        onMoveSegmentTransient(dragState.segmentId, targetTrackId, snappedStart);
      } else if (dragState.kind === 'resize-left') {
        const rawTime = Math.max(0, dragState.initialEdgeTime + deltaSec);
        const snapped = applySnap(rawTime, dragState.segmentId);
        onResizeSegmentTransient(dragState.segmentId, 'left', snapped);
      } else if (dragState.kind === 'resize-right') {
        const rawTime = Math.min(safeDuration, dragState.initialEdgeTime + deltaSec);
        const snapped = applySnap(rawTime, dragState.segmentId);
        onResizeSegmentTransient(dragState.segmentId, 'right', snapped);
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      const wasEdit = dragState.kind !== 'scrub';
      setDragState(null);
      if (wasEdit) {
        onEndTimelineDrag();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [
    applySnap,
    clientXToTime,
    dragState,
    onEndTimelineDrag,
    onMoveSegmentTransient,
    onResizeSegmentTransient,
    onSeek,
    pxPerSec,
    safeDuration,
    tracks,
  ]);

  const startScrub = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    onSeek(clientXToTime(e.clientX));
    setDragState({ kind: 'scrub', pointerId: e.pointerId });
  };

  const startBlockMove = (e: React.PointerEvent, seg: CaptionSegment, trackIdx: number) => {
    if (inlineEditId === seg.id) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    onSelectSegment(seg.id);
    onSelectTrack(getSegmentTrackId(seg));

    const track = tracks[trackIdx];
    if (track?.locked) return;

    onBeginTimelineDrag('Move caption on timeline');
    setDragState({
      kind: 'move',
      pointerId: e.pointerId,
      segmentId: seg.id,
      originClientX: e.clientX,
      originClientY: e.clientY,
      initialStart: seg.start,
      initialTrackIdx: trackIdx,
      duration: Math.max(0.2, seg.end - seg.start),
    });
  };

  const startBlockResize = (
    e: React.PointerEvent,
    seg: CaptionSegment,
    edge: 'left' | 'right',
    trackIdx: number
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    onSelectSegment(seg.id);

    const track = tracks[trackIdx];
    if (track?.locked) return;

    onBeginTimelineDrag('Resize caption timing');
    setDragState({
      kind: edge === 'left' ? 'resize-left' : 'resize-right',
      pointerId: e.pointerId,
      segmentId: seg.id,
      originClientX: e.clientX,
      initialEdgeTime: edge === 'left' ? seg.start : seg.end,
    });
  };

  const openInlineEdit = useCallback(
    (seg: CaptionSegment): boolean => {
      const track = tracks.find((t) => t.id === getSegmentTrackId(seg));
      if (track?.locked) return false;
      setCollapsed(false);
      setInlineEditId(seg.id);
      setInlineEditValue(seg.text);
      return true;
    },
    [tracks]
  );

  const commitInlineEdit = () => {
    if (inlineEditId && inlineEditValue.trim()) {
      onEditSegmentText(inlineEditId, inlineEditValue.trim());
    }
    setInlineEditId(null);
  };

  // Zoom helper keeping playhead centered
  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoom.toFixed(2))));
      const scroller = scrollContainerRef.current;
      const prevPxPerSec = timelineWidth / safeDuration;
      const centerTime = scroller
        ? (scroller.scrollLeft + scroller.clientWidth / 2) / Math.max(1, prevPxPerSec)
        : currentTime;

      setZoom(clamped);

      requestAnimationFrame(() => {
        if (!scroller) return;
        const newWidth = Math.max(scroller.clientWidth, Math.round(scroller.clientWidth * clamped));
        const newPxPerSec = newWidth / safeDuration;
        const nextScroll = Math.max(0, centerTime * newPxPerSec - scroller.clientWidth / 2);
        scroller.scrollLeft = nextScroll;
        setScrollLeft(nextScroll);
      });
    },
    [currentTime, safeDuration, timelineWidth]
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => applyZoom(zoom * 1.4),
      zoomOut: () => applyZoom(zoom / 1.4),
      resetZoom: () => applyZoom(1),
      startInlineEdit: (segmentId: string) => {
        const seg = segments.find((s) => s.id === segmentId);
        if (!seg) return false;
        return openInlineEdit(seg);
      },
      cancelInlineEdit: () => {
        if (!inlineEditId) return false;
        setInlineEditId(null);
        requestAnimationFrame(() => {
          rootContainerRef.current?.focus({ preventScroll: true });
        });
        return true;
      },
      isInlineEditing: () => Boolean(inlineEditId),
      scrollSegmentIntoView: (segmentId: string) => {
        const seg = segments.find((s) => s.id === segmentId);
        const scroller = scrollContainerRef.current;
        if (!seg || !scroller || zoom <= 1.01) return;
        const segStartX = seg.start * pxPerSec;
        const segEndX = seg.end * pxPerSec;
        const viewStart = scroller.scrollLeft;
        const viewEnd = viewStart + scroller.clientWidth;
        if (segStartX < viewStart + 24 || segEndX > viewEnd - 24) {
          const targetScroll = Math.max(0, segStartX - scroller.clientWidth * 0.25);
          scroller.scrollLeft = targetScroll;
          setScrollLeft(targetScroll);
        }
      },
      focusTimeline: () => {
        rootContainerRef.current?.focus({ preventScroll: true });
      },
    }),
    [applyZoom, inlineEditId, openInlineEdit, pxPerSec, segments, zoom]
  );

  // Mobile two-finger pinch-to-zoom on timeline
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), zoom };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchStartRef.current.dist > 10) {
        const scale = dist / pinchStartRef.current.dist;
        applyZoom(pinchStartRef.current.zoom * scale);
      }
    }
  };

  const handleTouchEnd = () => {
    pinchStartRef.current = null;
  };

  // Visible time window for virtualized ruler ticks & caption clips (keeps long timelines fast!)
  const visibleStartSec = Math.max(0, scrollLeft / Math.max(1, pxPerSec) - 2);
  const visibleEndSec = Math.min(
    safeDuration,
    (scrollLeft + viewportWidth) / Math.max(1, pxPerSec) + 2
  );

  const rulerTicks = useMemo(() => {
    const step = chooseTickStep(pxPerSec);
    const firstTick = Math.floor(visibleStartSec / step) * step;
    const out: number[] = [];
    for (let t = Math.max(0, firstTick); t <= Math.min(safeDuration, visibleEndSec + step); t += step) {
      out.push(Number(t.toFixed(2)));
    }
    return out;
  }, [pxPerSec, safeDuration, visibleEndSec, visibleStartSec]);

  const playheadX = Math.max(0, Math.min(timelineWidth, currentTime * pxPerSec));

  const dragPreviewSegment =
    dragState && dragState.kind !== 'scrub'
      ? segments.find((s) => s.id === dragState.segmentId) ?? null
      : null;

  return (
    <div
      ref={rootContainerRef}
      tabIndex={0}
      role="region"
      aria-label="Subtitle and audio timeline workspace"
      onFocusCapture={() => {
        setIsTimelineFocused(true);
        onTimelineFocusChange?.(true);
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsTimelineFocused(false);
          onTimelineFocusChange?.(false);
        }
      }}
      className={`bg-[#0D0F16] border-t select-none flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 transition-colors ${
        isTimelineFocused ? 'border-indigo-400/50' : 'border-white/[0.08]'
      }`}
    >
      {/* Top Professional NLE Action Toolbar */}
      <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 bg-[#11131C]">
        {/* Left: Undo/Redo + Real Clip Operations */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title={undoTooltip}
            aria-label={undoTooltip}
            className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] sm:min-h-[30px] sm:min-w-[30px] p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title={redoTooltip}
            aria-label={redoTooltip}
            className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] sm:min-h-[30px] sm:min-w-[30px] p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-white/[0.08] mx-0.5 sm:mx-1 shrink-0" />

          <button
            type="button"
            onClick={() => onAddSegment(activeTrackId)}
            title="Add caption block at playhead on active track"
            className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 rounded-md text-[11px] font-semibold text-white bg-indigo-500 hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>

          <button
            type="button"
            disabled={!canSplitSelected}
            onClick={() => selectedSegment && onSplitSegment(selectedSegment.id)}
            title={splitTooltip}
            aria-label={splitTooltip}
            className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 rounded-md text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Split</span>
          </button>

          <button
            type="button"
            disabled={!canMergeSelected}
            onClick={() => selectedSegment && onMergeSegment(selectedSegment.id)}
            title={mergeTooltip}
            aria-label={mergeTooltip}
            className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 rounded-md text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Merge className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Merge</span>
          </button>

          <button
            type="button"
            disabled={!selectedSegment || selectedTrackLocked}
            onClick={() => selectedSegment && onDuplicateSegment(selectedSegment.id)}
            title={duplicateTooltip}
            aria-label={duplicateTooltip}
            className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 rounded-md text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Duplicate</span>
          </button>

          <button
            type="button"
            disabled={!selectedSegment || selectedTrackLocked}
            onClick={() => selectedSegment && openInlineEdit(selectedSegment)}
            title={editTooltip}
            aria-label={editTooltip}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Edit</span>
          </button>

          <button
            type="button"
            disabled={(!selectedSegment && multiSelectedCount === 0) || (multiSelectedCount === 0 && selectedTrackLocked)}
            onClick={() => {
              if (multiSelectedCount > 1 && onDeleteSelectedSegments) {
                onDeleteSelectedSegments();
              } else if (selectedSegment) {
                onDeleteSegment(selectedSegment.id);
              }
            }}
            title={deleteTooltip}
            aria-label={deleteTooltip}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {multiSelectedCount > 1 ? `Delete (${multiSelectedCount})` : 'Delete'}
            </span>
          </button>

          {multiSelectedCount > 1 && (
            <span className="ml-1 inline-flex items-center gap-1.5 text-[11px] text-indigo-200 font-medium whitespace-nowrap">
              <span className="font-mono tabular-nums">{multiSelectedCount} selected</span>
              {onClearMultiSelection && (
                <button
                  type="button"
                  onClick={onClearMultiSelection}
                  className="text-slate-400 hover:text-white underline underline-offset-2"
                >
                  Clear
                </button>
              )}
            </span>
          )}
        </div>

        {/* Right: Live Drag HUD, Snap, Zoom Controls & Collapse */}
        <div className="flex items-center gap-1.5 shrink-0">
          {dragPreviewSegment && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/35 text-[11px] font-mono tabular-nums text-indigo-200">
              {formatShortTime(dragPreviewSegment.start)} – {formatShortTime(dragPreviewSegment.end)}
            </span>
          )}

          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            title="Toggle magnetic snapping to playhead & clip edges"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors ${
              snapEnabled
                ? 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                : 'border-white/[0.08] bg-white/[0.04] text-slate-400 hover:text-white'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Snap</span>
          </button>

          <div className="flex items-center gap-1 bg-[#0A0C12] border border-white/[0.08] rounded-md px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => applyZoom(zoom / 1.4)}
              disabled={zoom <= MIN_ZOOM}
              title={zoomOutTooltip}
              aria-label={zoomOutTooltip}
              className="p-1 text-slate-400 hover:text-white disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              aria-label="Timeline zoom"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.25}
              value={zoom}
              onChange={(e) => applyZoom(Number(e.target.value))}
              className="w-14 sm:w-20 accent-indigo-500"
            />
            <button
              type="button"
              onClick={() => applyZoom(zoom * 1.4)}
              disabled={zoom >= MAX_ZOOM}
              title={zoomInTooltip}
              aria-label={zoomInTooltip}
              className="p-1 text-slate-400 hover:text-white disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(1)}
              title="Reset timeline zoom to 1.0×"
              className="px-1 text-[10px] font-mono tabular-nums text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
            >
              {zoom.toFixed(1)}×
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Expand multi-track timeline' : 'Collapse timeline'}
            aria-label={collapsed ? 'Expand multi-track timeline' : 'Collapse timeline'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors"
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{collapsed ? 'Timeline' : 'Hide'}</span>
          </button>
        </div>
      </div>

      {/* Multi-Track Interactive Body */}
      {!collapsed && (
        <div className="flex min-w-0 relative">
          {/* Sticky Left Track Header Column */}
          <div className="w-[84px] sm:w-[140px] xl:w-[156px] shrink-0 bg-[#10131C] border-r border-white/[0.08] flex flex-col z-20">
            {/* Ruler Corner Cell */}
            <div
              style={{ height: `${RULER_HEIGHT}px` }}
              className="px-1.5 sm:px-2 border-b border-white/[0.06] flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400"
            >
              <span>{formatShortTime(currentTime)}</span>
              <span className="hidden sm:inline text-slate-600">{segments.length}</span>
            </div>

            {/* Waveform Row Header (Click row for Audio Controls, speaker button to Mute/Unmute) */}
            <div
              style={{ height: `${WAVEFORM_HEIGHT}px` }}
              onClick={() => onOpenAudioPanel?.()}
              title="Click to open Audio Controls"
              className="px-2 border-b border-white/[0.06] flex items-center justify-between gap-1 text-[11px] text-slate-400 cursor-pointer hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  disabled={sourceHasAudio === false || !audioSettings.originalAudioEnabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMuteAudio?.();
                  }}
                  title={
                    sourceHasAudio === false
                      ? 'No audio track in source video'
                      : !audioSettings.originalAudioEnabled
                      ? 'Original audio disabled'
                      : audioSettings.muted || audioSettings.volume === 0
                      ? 'Unmute audio'
                      : 'Mute audio'
                  }
                  aria-label={
                    audioSettings.muted || audioSettings.volume === 0 ? 'Unmute audio' : 'Mute audio'
                  }
                  className="p-0.5 rounded text-slate-300 hover:text-white disabled:opacity-35 shrink-0"
                >
                  {sourceHasAudio === false ||
                  !audioSettings.originalAudioEnabled ||
                  audioSettings.muted ||
                  audioSettings.volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
                  )}
                </button>
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1">
                    <span className="truncate font-medium text-slate-200">Audio</span>
                    <span className="hidden sm:inline font-mono tabular-nums text-[9px] text-slate-500">
                      {formatShortTime(waveform.duration > 0 ? waveform.duration : safeDuration)}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono tabular-nums text-slate-500 truncate">
                    {sourceHasAudio === false
                      ? 'No track'
                      : !audioSettings.originalAudioEnabled
                      ? 'Off'
                      : audioSettings.muted || audioSettings.volume === 0
                      ? 'Muted'
                      : `${audioSettings.volume}%${
                          audioSettings.fadeInEnabled || audioSettings.fadeOutEnabled ? ' · Fade' : ''
                        }`}
                  </div>
                </div>
              </div>
              {waveform.status === 'generating' && (
                <Loader2 className="w-3 h-3 animate-spin text-indigo-400 shrink-0" />
              )}
            </div>

            {/* Subtitle Track Headers (Primary, Secondary, Translated, Overlays) */}
            {tracks.map((track) => {
              const isActive = activeTrackId === track.id;
              const count = segments.filter((s) => getSegmentTrackId(s) === track.id).length;

              return (
                <div
                  key={track.id}
                  style={{ height: `${TRACK_ROW_HEIGHT}px` }}
                  onClick={() => onSelectTrack(track.id)}
                  className={`px-2 border-b border-white/[0.05] flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                    isActive ? 'bg-indigo-500/12' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: track.color, opacity: track.visible ? 1 : 0.35 }}
                    />
                    <span
                      className={`text-[11px] truncate font-medium ${
                        track.visible ? 'text-slate-200' : 'text-slate-500 line-through'
                      }`}
                    >
                      <span className="hidden sm:inline">{track.name}</span>
                      <span className="sm:hidden">{track.shortName}</span>
                    </span>
                    {count > 0 && (
                      <span className="hidden sm:inline text-[10px] font-mono text-slate-500">
                        {count}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      title={track.visible ? `Hide ${track.name}` : `Show ${track.name}`}
                      aria-label={track.visible ? `Hide ${track.name}` : `Show ${track.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTrackVisibility(track.id);
                      }}
                      className={`p-1 rounded transition-colors ${
                        track.visible
                          ? 'text-slate-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-300'
                      }`}
                    >
                      {track.visible ? (
                        <Eye className="w-3 h-3" />
                      ) : (
                        <EyeOff className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={track.locked ? `Unlock ${track.name}` : `Lock ${track.name}`}
                      aria-label={track.locked ? `Unlock ${track.name}` : `Lock ${track.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTrackLock(track.id);
                      }}
                      className={`p-1 rounded transition-colors ${
                        track.locked
                          ? 'text-amber-400 hover:text-amber-300'
                          : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      {track.locked ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Horizontally Scrollable Multi-Track Timeline Canvas */}
          <div
            ref={scrollContainerRef}
            onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                applyZoom(e.deltaY < 0 ? zoom * 1.2 : zoom / 1.2);
              }
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#0A0C12] touch-pan-x"
          >
            <div
              style={{ width: `${timelineWidth}px` }}
              className="relative flex flex-col"
            >
              {/* 1. Interactive Time Ruler */}
              <div
                style={{ height: `${RULER_HEIGHT}px` }}
                onPointerDown={startScrub}
                role="slider"
                aria-label="Timeline playhead ruler"
                aria-valuemin={0}
                aria-valuemax={Math.round(safeDuration)}
                aria-valuenow={Math.round(currentTime)}
                tabIndex={0}
                className="relative border-b border-white/[0.08] bg-[#0F121A] cursor-pointer touch-none"
              >
                {rulerTicks.map((t) => {
                  const x = t * pxPerSec;
                  return (
                    <div
                      key={t}
                      style={{ left: `${x}px` }}
                      className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                    >
                      <span className="pl-1 pt-0.5 text-[10px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatShortTime(t)}
                      </span>
                      <span className="w-px h-2 bg-white/15" />
                    </div>
                  );
                })}
              </div>

              {/* 2. Synchronized Local Audio Waveform Track */}
              <div
                style={{ height: `${WAVEFORM_HEIGHT}px` }}
                onPointerDown={startScrub}
                className="relative border-b border-white/[0.06] bg-[#0C0E16] cursor-pointer touch-none"
              >
                <canvas
                  ref={waveformCanvasRef}
                  style={{
                    position: 'sticky',
                    left: 0,
                    width: `${viewportWidth}px`,
                    height: `${WAVEFORM_HEIGHT}px`,
                  }}
                  className="block pointer-events-none"
                />
                {sourceHasAudio === false ? (
                  <span
                    style={{ position: 'sticky', left: 10 }}
                    className="absolute top-1/2 -translate-y-1/2 text-[10px] text-slate-500 pointer-events-none"
                  >
                    No audio track detected in source video
                  </span>
                ) : !audioSettings.originalAudioEnabled ? (
                  <span
                    style={{ position: 'sticky', left: 10 }}
                    className="absolute top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"
                  >
                    Original audio off — export without audio
                  </span>
                ) : waveform.status === 'unavailable' ? (
                  <span
                    style={{ position: 'sticky', left: 10 }}
                    className="absolute top-1/2 -translate-y-1/2 text-[10px] text-slate-600 pointer-events-none"
                  >
                    Audio waveform unavailable for this codec
                  </span>
                ) : null}
              </div>

              {/* 3. Multi-Track Subtitle Lanes */}
              {tracks.map((track, trackIdx) => {
                const trackSegments = segments.filter((seg) => {
                  if (getSegmentTrackId(seg) !== track.id) return false;
                  // Virtualize: render clips intersecting visible viewport (+ buffer)
                  return seg.end >= visibleStartSec && seg.start <= visibleEndSec;
                });

                const isActiveTrack = activeTrackId === track.id;

                return (
                  <div
                    key={track.id}
                    style={{ height: `${TRACK_ROW_HEIGHT}px` }}
                    onPointerDown={(e) => {
                      if (e.target === e.currentTarget) {
                        onSelectTrack(track.id);
                        onSeek(clientXToTime(e.clientX));
                      }
                    }}
                    className={`relative border-b border-white/[0.05] transition-colors ${
                      track.locked
                        ? 'bg-[#090B10]/80'
                        : isActiveTrack
                        ? 'bg-indigo-500/[0.04]'
                        : 'bg-[#0A0C12]'
                    }`}
                  >
                    {trackSegments.map((seg) => {
                      const leftPx = Math.max(0, seg.start * pxPerSec);
                      const widthPx = Math.max(24, (seg.end - seg.start) * pxPerSec);
                      const isSelected = selectedIdSet.has(seg.id);
                      const isPrimarySelected = seg.id === selectedSegmentId;
                      const isActiveNow = currentTime >= seg.start && currentTime <= seg.end;
                      const isEditingInline = inlineEditId === seg.id;

                      return (
                        <div
                          key={seg.id}
                          aria-selected={isSelected}
                          style={{
                            left: `${leftPx}px`,
                            width: `${widthPx}px`,
                            borderColor: isSelected
                              ? '#FFFFFF'
                              : isActiveNow
                              ? track.color
                              : `${track.color}66`,
                            backgroundColor: isSelected
                              ? `${track.color}55`
                              : isActiveNow
                              ? `${track.color}38`
                              : `${track.color}24`,
                            opacity: track.visible ? 1 : 0.4,
                          }}
                          onPointerDown={(e) => {
                            if (!isEditingInline) {
                              rootContainerRef.current?.focus({ preventScroll: true });
                            }
                            startBlockMove(e, seg, trackIdx);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            openInlineEdit(seg);
                          }}
                          title={`${formatShortTime(seg.start)} – ${formatShortTime(seg.end)}: ${seg.text}`}
                          className={`absolute top-1 bottom-1 rounded-md border flex items-center overflow-hidden touch-none ${
                            track.locked
                              ? 'cursor-not-allowed'
                              : isEditingInline
                              ? 'cursor-text z-30'
                              : 'cursor-grab active:cursor-grabbing'
                          } ${
                            isPrimarySelected
                              ? 'z-20 shadow-md ring-1 ring-white/70'
                              : isSelected
                              ? 'z-20 ring-1 ring-indigo-300/70'
                              : 'z-10'
                          }`}
                        >
                          {/* Left Resize Handle (generous touch hitbox on mobile) */}
                          {!track.locked && !isEditingInline && (
                            <div
                              onPointerDown={(e) => startBlockResize(e, seg, 'left', trackIdx)}
                              title="Drag to adjust start time"
                              className="w-4 sm:w-2.5 h-full shrink-0 cursor-ew-resize flex items-center justify-center hover:bg-white/25 active:bg-white/30 transition-colors touch-none"
                            >
                              <span className="w-0.5 h-3.5 rounded-full bg-white/60" />
                            </div>
                          )}

                          {/* Block Content or Direct Inline Text Editor */}
                          <div className="flex-1 min-w-0 px-1 overflow-hidden">
                            {isEditingInline ? (
                              <input
                                type="text"
                                autoFocus
                                value={inlineEditValue}
                                onChange={(e) => setInlineEditValue(e.target.value)}
                                onBlur={commitInlineEdit}
                                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    commitInlineEdit();
                    requestAnimationFrame(() => {
                      rootContainerRef.current?.focus({ preventScroll: true });
                    });
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setInlineEditId(null);
                    requestAnimationFrame(() => {
                      rootContainerRef.current?.focus({ preventScroll: true });
                    });
                  }
                }}
                                onPointerDown={(e) => e.stopPropagation()}
                                className="w-full bg-[#090B10] text-white text-[11px] px-1 py-0.5 rounded border border-indigo-400 focus:outline-none"
                              />
                            ) : (
                              <span
                                style={
                                  captionStyle
                                    ? {
                                        fontFamily: resolveSafeFontStack(captionStyle.fontFamily).stack,
                                        fontStyle: captionStyle.italic ? 'italic' : 'normal',
                                      }
                                    : undefined
                                }
                                className="block text-[11px] font-medium text-white truncate leading-tight"
                              >
                                {captionStyle ? applyTextCase(seg.text, captionStyle) : seg.text}
                              </span>
                            )}
                          </div>

                          {/* Right Resize Handle (generous touch hitbox on mobile) */}
                          {!track.locked && !isEditingInline && (
                            <div
                              onPointerDown={(e) => startBlockResize(e, seg, 'right', trackIdx)}
                              title="Drag to adjust end time"
                              className="w-4 sm:w-2.5 h-full shrink-0 cursor-ew-resize flex items-center justify-center hover:bg-white/25 active:bg-white/30 transition-colors touch-none"
                            >
                              <span className="w-0.5 h-3.5 rounded-full bg-white/60" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Global Synchronized Playhead Needle */}
              <div
                style={{ left: `${playheadX}px` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-indigo-400 z-30 shadow-[0_0_8px_rgba(99,102,241,0.75)]"
              >
                <div className="w-3 h-3 -ml-[5px] rounded-b-sm bg-indigo-400 flex items-center justify-center">
                  <Maximize className="w-1.5 h-1.5 text-slate-950 opacity-0" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
