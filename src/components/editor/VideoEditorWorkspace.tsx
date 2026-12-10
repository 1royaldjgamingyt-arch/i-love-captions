import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crop,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Keyboard,
  Maximize2,
  Minimize2,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Subtitles,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CAPTION_PRESETS, getPresetById } from '../../data/presets';
import {
  computeTargetDimensions,
  getAspectRatioOption,
  resolveAspectRatioValue,
} from '../../data/aspectRatios';
import {
  AudioSettings,
  CaptionProject,
  CaptionSegment,
  CaptionStyle,
  CustomFontRecord,
  ExportAspectRatio,
  ExportConfig,
  ExportProgress,
  ProjectVideoMetadata,
  SubtitleTrack,
  TranscriptionProgress,
  VideoFramingMode,
  VideoMetadata,
  WhisperModelId,
} from '../../types/caption';
import {
  drawSafeAreaGuides,
  drawVideoFrameWithFraming,
  renderMultiTrackCaptionsToCanvas,
} from '../../lib/captionRenderer';
import {
  downloadTextFile,
  exportToSRT,
  formatShortTime,
  splitCaptionSegment,
  syncSegmentTextEdit,
  updateWordInSegment,
} from '../../lib/subtitles';
import { formatDuration } from '../../lib/audioExtractor';
import {
  DEFAULT_AUDIO_SETTINGS,
  LiveVideoAudioEngine,
  resolveEffectiveFades,
  sanitizeAudioSettings,
} from '../../lib/audioProcessor';
import { LocalWhisperEngine } from '../../lib/whisperClient';
import { exportCaptionedVideo, ExportEngineError } from '../../lib/videoExporter';
import { sanitizeExportConfigForDevice } from '../../lib/exportCapabilities';
import {
  ensureFontLoaded,
  FontAvailabilityStatus,
  isFontFamilyLoaded,
  loadFontPreferences,
  probeLibraryFontAvailability,
  recordRecentFont,
  restoreSavedCustomFonts,
  saveLastTypographyPreference,
} from '../../lib/fontManager';
import {
  buildDefaultProject,
  buildTranscriptionText,
  computeProjectStatus,
  createProjectId,
  downloadProjectBackup,
  getActiveProjectId,
  getProjectById,
  importProjectBackupFile,
  listProjects,
  loadLocalDraft,
  normalizeToCaptionProject,
  saveProject,
  setActiveProjectId,
} from '../../lib/storage';
import {
  createSegmentOnTrack,
  DEFAULT_SUBTITLE_TRACKS,
  duplicateSegmentOnTimeline,
  ensureTracks,
  findAdjacentSegment,
  getSegmentTrackId,
  mergeSegmentWithNextOnTrack,
  moveSegmentOnTimeline,
  resizeSegmentOnTimeline,
  sortSegments,
} from '../../lib/timelineEngine';
import { generateAudioWaveform, WaveformData } from '../../lib/waveformGenerator';
import { useEditorHistory } from '../../hooks/useEditorHistory';
import { VideoDropzone } from './VideoDropzone';
import { CaptionStylePanel, RightPanelTab } from './CaptionStylePanel';
import { FontLibrarySheet } from './FontLibraryPanel';
import { LeftPanelTab, SubtitleListPanel } from './SubtitleListPanel';
import { TimelineBar, TimelineBarHandle } from './TimelineBar';
import {
  KeyboardShortcutsDialog,
  ShortcutDialogTab,
} from './KeyboardShortcutsDialog';
import {
  MissingVideoReconnectCard,
  ProjectHeaderBar,
  ProjectSaveState,
} from './ProjectHeaderBar';
import { ProjectsDashboard } from '../projects/ProjectsDashboard';
import { isApplePlatform } from '../../lib/historyManager';
import {
  formatShortcutTooltip,
  isEditableTextTarget,
  isTouchPrimaryDevice,
  KeyBinding,
  loadShortcutPreferences,
  matchShortcutAction,
  resolveActiveBindings,
  saveShortcutPreferences,
  ShortcutActionId,
  StoredShortcutPreferences,
} from '../../lib/keyboardShortcuts';

interface VideoEditorWorkspaceProps {
  initialPresetId?: string;
  initialAspectRatio?: ExportAspectRatio;
  initialProjectId?: string;
  startNewProject?: boolean;
}

interface EditorDoc {
  segments: CaptionSegment[];
  tracks: SubtitleTrack[];
  style: CaptionStyle;
  exportConfig: ExportConfig;
  audioSettings: AudioSettings;
  showSafeGuides: boolean;
  playbackRate: number;
  activeTrackId: string;
}

const PLAYBACK_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
const QUICK_RATIOS: ExportAspectRatio[] = ['original', '9:16', '16:9', '1:1', '4:5', '21:9'];
const FRAME_STEP_SECONDS = 1 / 30;

const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  resolution: '1080p',
  fps: 'original',
  quality: 'balanced',
  aspectRatio: 'original',
  customWidth: 1080,
  customHeight: 1920,
  format: 'mp4',
  includeCaptions: true,
  fitMode: 'cover',
  backgroundColor: '#0B0C10',
  blurIntensity: 22,
};

const EMPTY_WAVEFORM: WaveformData = {
  peaks: new Float32Array(0),
  duration: 1,
  status: 'idle',
  progress: 0,
};

function parseTimestampInput(raw: string, maxDuration: number): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    const val = Number(cleaned);
    return Number.isFinite(val) ? Math.max(0, Math.min(maxDuration, val)) : null;
  }
  const parts = cleaned.split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  let seconds = 0;
  if (parts.length === 2) {
    seconds = parts[0] * 60 + parts[1];
  } else if (parts.length === 3) {
    seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else {
    return null;
  }
  return Math.max(0, Math.min(maxDuration, seconds));
}

function formatClockTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'just now';
  }
}

function toProjectVideoMeta(meta: VideoMetadata): ProjectVideoMetadata {
  return {
    name: meta.name,
    sizeBytes: meta.sizeBytes,
    duration: meta.duration,
    width: meta.width,
    height: meta.height,
    mimeType: meta.mimeType,
    ...(meta.thumbnailDataUrl ? { thumbnailDataUrl: meta.thumbnailDataUrl } : {}),
    ...(typeof meta.detectedFps === 'number' ? { detectedFps: meta.detectedFps } : {}),
    ...(typeof meta.hasAudio === 'boolean' ? { hasAudio: meta.hasAudio } : {}),
  };
}

function describeStyleChange(
  prev: CaptionStyle,
  next: CaptionStyle
): { label: string; groupKey?: string; immediate: boolean } {
  if (next.presetId !== prev.presetId) {
    return { label: 'Apply caption style', immediate: true };
  }
  if (next.animationMode !== prev.animationMode) {
    return { label: 'Change caption animation', immediate: true };
  }
  if (next.fontFamily !== prev.fontFamily) {
    return { label: `Change font to ${next.fontFamily}`, immediate: true };
  }
  if (next.fontSize !== prev.fontSize) {
    return { label: 'Change font size', groupKey: 'style:fontSize', immediate: false };
  }
  if (
    next.fontWeight !== prev.fontWeight ||
    next.italic !== prev.italic ||
    next.uppercase !== prev.uppercase ||
    next.textTransform !== prev.textTransform ||
    next.alignment !== prev.alignment
  ) {
    return { label: 'Change typography', immediate: true };
  }
  if (
    next.letterSpacing !== prev.letterSpacing ||
    next.lineHeight !== prev.lineHeight ||
    next.wordSpacing !== prev.wordSpacing ||
    next.maxWordsPerLine !== prev.maxWordsPerLine
  ) {
    return { label: 'Adjust text spacing', groupKey: 'style:spacing', immediate: false };
  }
  if (
    next.textColor !== prev.textColor ||
    next.highlightColor !== prev.highlightColor ||
    next.secondaryColor !== prev.secondaryColor ||
    next.gradientEnabled !== prev.gradientEnabled ||
    next.gradientFrom !== prev.gradientFrom ||
    next.gradientTo !== prev.gradientTo ||
    next.colorEffect !== prev.colorEffect
  ) {
    return { label: 'Change text color', groupKey: 'style:color', immediate: false };
  }
  if (
    next.outlineColor !== prev.outlineColor ||
    next.outlineWidth !== prev.outlineWidth ||
    next.outlineOnly !== prev.outlineOnly
  ) {
    return { label: 'Change caption outline', groupKey: 'style:outline', immediate: false };
  }
  if (
    next.shadowColor !== prev.shadowColor ||
    next.shadowBlur !== prev.shadowBlur ||
    next.shadowOffsetX !== prev.shadowOffsetX ||
    next.shadowOffsetY !== prev.shadowOffsetY ||
    next.shadow3dDepth !== prev.shadow3dDepth ||
    next.glowColor !== prev.glowColor ||
    next.glowIntensity !== prev.glowIntensity
  ) {
    return { label: 'Change shadow & glow', groupKey: 'style:shadow', immediate: false };
  }
  if (
    next.backgroundColor !== prev.backgroundColor ||
    next.backgroundOpacity !== prev.backgroundOpacity ||
    next.backgroundPaddingX !== prev.backgroundPaddingX ||
    next.backgroundPaddingY !== prev.backgroundPaddingY ||
    next.backgroundRadius !== prev.backgroundRadius ||
    next.highlightBgColor !== prev.highlightBgColor ||
    next.borderColor !== prev.borderColor ||
    next.borderWidth !== prev.borderWidth ||
    next.glassBackdrop !== prev.glassBackdrop
  ) {
    return { label: 'Change caption background', groupKey: 'style:bg', immediate: false };
  }
  if (
    next.verticalOffset !== prev.verticalOffset ||
    next.horizontalOffset !== prev.horizontalOffset ||
    next.position !== prev.position
  ) {
    return { label: 'Change caption position', groupKey: 'style:position', immediate: false };
  }
  return { label: 'Update caption style', groupKey: 'style:general', immediate: false };
}

function describeExportConfigChange(
  prev: ExportConfig,
  next: ExportConfig
): { label: string; groupKey?: string; immediate: boolean } {
  if (next.aspectRatio !== prev.aspectRatio) {
    const arLabel = next.aspectRatio === 'original' ? 'Original' : next.aspectRatio;
    return { label: `Change aspect ratio (${arLabel})`, immediate: true };
  }
  if (next.fitMode !== prev.fitMode) {
    return { label: 'Change video framing', immediate: true };
  }
  if (next.customWidth !== prev.customWidth || next.customHeight !== prev.customHeight) {
    return { label: 'Change custom dimensions', groupKey: 'export:dims', immediate: false };
  }
  if (next.backgroundColor !== prev.backgroundColor) {
    return { label: 'Change frame background color', groupKey: 'export:bgColor', immediate: false };
  }
  if (next.blurIntensity !== prev.blurIntensity) {
    return { label: 'Adjust background blur', groupKey: 'export:blur', immediate: false };
  }
  if (
    next.resolution !== prev.resolution ||
    next.fps !== prev.fps ||
    next.quality !== prev.quality ||
    next.format !== prev.format ||
    next.includeCaptions !== prev.includeCaptions
  ) {
    return { label: 'Update export settings', immediate: true };
  }
  return { label: 'Update canvas settings', immediate: true };
}

export const VideoEditorWorkspace: React.FC<VideoEditorWorkspaceProps> = ({
  initialPresetId,
  initialAspectRatio,
  initialProjectId,
  startNewProject = false,
}) => {
  const [video, setVideo] = useState<VideoMetadata | null>(null);
  const history = useEditorHistory<EditorDoc>(
    () => ({
      segments: [],
      tracks: DEFAULT_SUBTITLE_TRACKS.map((t) => ({ ...t })),
      style: initialPresetId
        ? { ...getPresetById(initialPresetId).style, horizontalOffset: 50 }
        : { ...CAPTION_PRESETS[0].style, horizontalOffset: 50 },
      exportConfig: {
        ...DEFAULT_EXPORT_CONFIG,
        aspectRatio: initialAspectRatio ?? DEFAULT_EXPORT_CONFIG.aspectRatio,
      },
      audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
      showSafeGuides: false,
      playbackRate: 1,
      activeTrackId: 'primary',
    }),
    { maxHistory: 100 }
  );
  const {
    segments,
    tracks,
    style,
    exportConfig,
    audioSettings,
    showSafeGuides,
    playbackRate,
    activeTrackId,
  } = history.state;

  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [historyFeedback, setHistoryFeedback] = useState<string | null>(null);
  const historyFeedbackTimerRef = useRef<number | null>(null);

  const showTransientHistoryFeedback = useCallback((message: string) => {
    setHistoryFeedback(message);
    if (historyFeedbackTimerRef.current !== null) {
      window.clearTimeout(historyFeedbackTimerRef.current);
    }
    historyFeedbackTimerRef.current = window.setTimeout(() => {
      setHistoryFeedback(null);
      historyFeedbackTimerRef.current = null;
    }, 2200);
  }, []);

  // Smart debounced history batching so rapid typing & slider drags group cleanly per control
  const debouncedBatchTimerRef = useRef<number | null>(null);
  const debouncedBatchGroupRef = useRef<string | null>(null);
  const flushDebouncedBatch = useCallback(() => {
    if (debouncedBatchTimerRef.current !== null) {
      window.clearTimeout(debouncedBatchTimerRef.current);
      debouncedBatchTimerRef.current = null;
      debouncedBatchGroupRef.current = null;
      history.endBatch();
    }
  }, [history]);

  const applyDebouncedDocUpdate = useCallback(
    (
      updater: (prev: EditorDoc) => EditorDoc,
      options?: { label?: string; groupKey?: string; delayMs?: number }
    ) => {
      const groupKey = options?.groupKey ?? 'edit';
      const label = options?.label ?? 'Edit';
      const delayMs = options?.delayMs ?? 450;

      // Flush prior batch immediately if user switched to a different control/segment
      if (
        debouncedBatchTimerRef.current !== null &&
        debouncedBatchGroupRef.current !== groupKey
      ) {
        window.clearTimeout(debouncedBatchTimerRef.current);
        debouncedBatchTimerRef.current = null;
        debouncedBatchGroupRef.current = null;
        history.endBatch();
      }

      if (debouncedBatchTimerRef.current === null) {
        history.beginBatch(label, groupKey);
        debouncedBatchGroupRef.current = groupKey;
      } else {
        window.clearTimeout(debouncedBatchTimerRef.current);
      }

      history.setTransient(updater);
      debouncedBatchTimerRef.current = window.setTimeout(() => {
        debouncedBatchTimerRef.current = null;
        debouncedBatchGroupRef.current = null;
        history.endBatch(label);
      }, delayMs);
    },
    [history]
  );

  // Audio waveform & Web Audio live preview engine
  const [waveform, setWaveform] = useState<WaveformData>(EMPTY_WAVEFORM);
  const waveformAbortRef = useRef<AbortController | null>(null);
  const audioEngineRef = useRef<LiveVideoAudioEngine | null>(null);
  const lastMeterUpdateRef = useRef(0);
  const [liveAudioLevel, setLiveAudioLevel] = useState(0);

  const getAudioEngine = useCallback((): LiveVideoAudioEngine => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new LiveVideoAudioEngine();
    }
    return audioEngineRef.current;
  }, []);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isEditingJumpTime, setIsEditingJumpTime] = useState(false);
  const [jumpTimeInput, setJumpTimeInput] = useState('');

  // Professional Keyboard Shortcuts & Customization state
  const [shortcutPrefs, setShortcutPrefs] = useState<StoredShortcutPreferences>(() =>
    loadShortcutPreferences()
  );
  const [showShortcutsDialog, setShowShortcutsDialog] = useState(false);
  const [shortcutsDialogTab, setShortcutsDialogTab] = useState<ShortcutDialogTab>('help');
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => isTouchPrimaryDevice());
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<string[]>([]);
  const [focusEditRequest, setFocusEditRequest] = useState<{
    segmentId: string;
    nonce: number;
  } | null>(null);
  const timelineRef = useRef<TimelineBarHandle | null>(null);
  const timelineHasFocusRef = useRef(false);

  const shortcutBindings = useMemo(
    () => resolveActiveBindings(shortcutPrefs.customBindings),
    [shortcutPrefs.customBindings]
  );
  const activeShortcutPlatform: 'mac' | 'win' = useMemo(
    () => (isApplePlatform() ? 'mac' : 'win'),
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(pointer: coarse) and (hover: none)');
    const update = () => setIsTouchDevice(mq.matches);
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    return undefined;
  }, []);

  const updateShortcutPrefs = useCallback(
    (updater: (prev: StoredShortcutPreferences) => StoredShortcutPreferences) => {
      setShortcutPrefs((prev) => {
        const next = updater(prev);
        saveShortcutPreferences(next);
        return next;
      });
    },
    []
  );

  const handleUpdateShortcutBinding = useCallback(
    (actionId: ShortcutActionId, nextBinding: KeyBinding, swapWithId?: ShortcutActionId) => {
      updateShortcutPrefs((prev) => {
        const currentResolved = resolveActiveBindings(prev.customBindings);
        const nextCustom = { ...prev.customBindings };
        if (swapWithId && swapWithId !== actionId) {
          nextCustom[swapWithId] = currentResolved[actionId];
        }
        nextCustom[actionId] = nextBinding;
        return {
          ...prev,
          customBindings: nextCustom,
        };
      });
    },
    [updateShortcutPrefs]
  );

  const handleResetSingleShortcut = useCallback(
    (actionId: ShortcutActionId) => {
      updateShortcutPrefs((prev) => {
        const nextCustom = { ...prev.customBindings };
        delete nextCustom[actionId];
        return {
          ...prev,
          customBindings: nextCustom,
        };
      });
    },
    [updateShortcutPrefs]
  );

  const handleRestoreDefaultShortcuts = useCallback(() => {
    updateShortcutPrefs((prev) => ({
      ...prev,
      customBindings: {},
    }));
  }, [updateShortcutPrefs]);

  const handleToggleTouchShortcuts = useCallback(
    (enabled: boolean) => {
      updateShortcutPrefs((prev) => ({
        ...prev,
        enableOnTouchDevices: enabled,
      }));
    },
    [updateShortcutPrefs]
  );

  const openShortcutsHelp = useCallback((tab: ShortcutDialogTab = 'help') => {
    setShortcutsDialogTab(tab);
    setShowShortcutsDialog(true);
  }, []);

  // Local IndexedDB Project Save & Restore state
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('Untitled Project 1');
  const [projectCreatedAt, setProjectCreatedAt] = useState<number>(() => Date.now());
  const [expectedVideoMeta, setExpectedVideoMeta] = useState<ProjectVideoMetadata | null>(null);
  const [lastExportedAt, setLastExportedAt] = useState<number | undefined>(undefined);
  const [savedProjects, setSavedProjects] = useState<CaptionProject[]>([]);
  const [saveState, setSaveState] = useState<ProjectSaveState>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [saveConfirmation, setSaveConfirmation] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState(false);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [reconnectNotice, setReconnectNotice] = useState<string | null>(null);

  const isProjectReadyRef = useRef(false);
  const suppressNextDirtyRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const saveConfirmTimerRef = useRef<number | null>(null);
  const saveSeqRef = useRef(0);
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));

  // Interactive drag-to-reposition state
  const [isDraggingCaption, setIsDraggingCaption] = useState(false);
  const dragStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  // Responsive preview box sizing via ResizeObserver so ANY ratio (9:21 to 21:9) fits cleanly
  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const [stageViewportSize, setStageViewportSize] = useState({ width: 640, height: 380 });

  // Responsive viewport tier ('mobile' < 768px | 'tablet' 768-1023px | 'desktop' >= 1024px)
  const [viewportTier, setViewportTier] = useState<'mobile' | 'tablet' | 'desktop'>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 768) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'desktop';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncTier = () => {
      const w = window.innerWidth;
      setViewportTier(w < 768 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop');
    };
    syncTier();
    window.addEventListener('resize', syncTier, { passive: true });
    return () => window.removeEventListener('resize', syncTier);
  }, []);

  // Desktop collapsible side panels + Tablet 2-column inspector state
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [tabletInspectorGroup, setTabletInspectorGroup] = useState<'left' | 'right'>('left');
  const [tabletInspectorCollapsed, setTabletInspectorCollapsed] = useState(false);

  // Mobile bottom-sheet drawer state (keeps video preview live above sheet)
  const [mobileSheet, setMobileSheet] = useState<
    null | 'captions' | 'audio' | 'styles' | 'ratio' | 'export'
  >(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);

  // Close mobile bottom sheet on Escape
  useEffect(() => {
    if (!mobileSheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSheet]);

  // Panels tab state
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('ai');
  const [rightTab, setRightTab] = useState<RightPanelTab>('presets');

  // Local Whisper ASR state
  const [selectedModel, setSelectedModel] = useState<WhisperModelId>('Xenova/whisper-tiny.en');
  const [selectedLanguage, setSelectedLanguage] = useState('auto');
  const [transcription, setTranscription] = useState<TranscriptionProgress>({
    status: 'idle',
    progress: 0,
    message: '',
  });
  const whisperRef = useRef<LocalWhisperEngine | null>(null);
  const resumeCursorRef = useRef<{
    startChunkIndex: number;
    processedSeconds: number;
    segments: CaptionSegment[];
    detectedLanguage?: string;
    detectedLanguageConfidence?: number;
    fileSig: string;
  } | null>(null);

  // Export progress & device capability notices
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    status: 'idle',
    progress: 0,
    message: '',
  });
  const [exportAdjustmentNotice, setExportAdjustmentNotice] = useState<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  // Custom Font Upload & Verified Font Library state
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>([]);
  const [fontAvailabilityMap, setFontAvailabilityMap] = useState<
    Record<string, FontAvailabilityStatus>
  >({});
  const [isProbingFonts, setIsProbingFonts] = useState(true);
  const [fontRevision, setFontRevision] = useState(0);
  const [showFontSheet, setShowFontSheet] = useState(false);

  // DOM refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameBoxRef = useRef<HTMLDivElement | null>(null);

  // Restore locally saved custom fonts (IndexedDB) + verify real runtime font availability
  useEffect(() => {
    let active = true;
    setIsProbingFonts(true);

    restoreSavedCustomFonts()
      .then((records) => {
        if (!active) return;
        setCustomFonts(records);
        setFontRevision((v) => v + 1);
      })
      .catch(() => {});

    probeLibraryFontAvailability()
      .then((map) => {
        if (!active) return;
        setFontAvailabilityMap(map);
        setIsProbingFonts(false);
        setFontRevision((v) => v + 1);
      })
      .catch(() => {
        if (active) setIsProbingFonts(false);
      });

    const handleLoadingDone = () => {
      if (active) setFontRevision((v) => v + 1);
    };

    if (typeof document !== 'undefined' && document.fonts?.addEventListener) {
      document.fonts.addEventListener('loadingdone', handleLoadingDone);
    }

    return () => {
      active = false;
      if (typeof document !== 'undefined' && document.fonts?.removeEventListener) {
        document.fonts.removeEventListener('loadingdone', handleLoadingDone);
      }
    };
  }, []);

  // Ensure the active caption font is actively loaded and trigger a clean canvas repaint
  useEffect(() => {
    let active = true;
    if (!style.fontFamily) return;
    void ensureFontLoaded(style.fontFamily, style.fontWeight, style.italic, 2400).then((loaded) => {
      if (!active) return;
      if (loaded) {
        setFontAvailabilityMap((prev) =>
          prev[style.fontFamily] === 'loaded' ? prev : { ...prev, [style.fontFamily]: 'loaded' }
        );
      }
      setFontRevision((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [style.fontFamily, style.fontWeight, style.italic]);

  // Persist local typography preferences smoothly across sessions
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveLastTypographyPreference(style);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    style.fontFamily,
    style.fontSize,
    style.fontWeight,
    style.italic,
    style.uppercase,
    style.textTransform,
    style.letterSpacing,
    style.lineHeight,
    style.alignment,
  ]);

  // Build a complete serializable CaptionProject snapshot (never contains video binary)
  const buildCurrentProjectSnapshot = useCallback(
    (overrides?: {
      id?: string;
      name?: string;
      createdAt?: number;
      videoMeta?: ProjectVideoMetadata | null;
      lastExportedAt?: number;
      exportConfig?: ExportConfig;
    }): CaptionProject => {
      const id = overrides?.id ?? activeProjectId ?? createProjectId();
      const name = (overrides?.name ?? projectName).trim() || 'Untitled Project 1';
      const createdAt = overrides?.createdAt ?? projectCreatedAt;
      const resolvedVideoMeta =
        overrides && 'videoMeta' in overrides
          ? overrides.videoMeta ?? undefined
          : video
          ? toProjectVideoMeta(video)
          : expectedVideoMeta ?? undefined;
      const resolvedExportConfig = overrides?.exportConfig ?? exportConfig;
      const resolvedExportedAt =
        overrides && 'lastExportedAt' in overrides ? overrides.lastExportedAt : lastExportedAt;

      return {
        id,
        schemaVersion: 2,
        name,
        createdAt,
        updatedAt: Date.now(),
        status: computeProjectStatus({
          segments,
          style,
          lastExportedAt: resolvedExportedAt,
        }),
        ...(resolvedVideoMeta ? { videoMeta: resolvedVideoMeta } : {}),
        transcription: {
          fullText: buildTranscriptionText(segments),
          selectedModel,
          selectedLanguage,
          ...(transcription.detectedLanguage
            ? { detectedLanguage: transcription.detectedLanguage }
            : {}),
          hasWordTimestamps: segments.some((s) => s.hasWordTimestamps === true),
        },
        segments,
        tracks,
        style,
        exportConfig: resolvedExportConfig,
        audioSettings,
        editorSettings: {
          showSafeGuides,
          playbackRate,
          activeTrackId,
          lastPlayheadTime: Number(currentTime.toFixed(2)),
        },
        ...(resolvedExportedAt ? { lastExportedAt: resolvedExportedAt } : {}),
      };
    },
    [
      activeProjectId,
      projectName,
      projectCreatedAt,
      video,
      expectedVideoMeta,
      exportConfig,
      audioSettings,
      lastExportedAt,
      segments,
      style,
      selectedModel,
      selectedLanguage,
      transcription.detectedLanguage,
      tracks,
      showSafeGuides,
      playbackRate,
      activeTrackId,
      currentTime,
    ]
  );

  const showTransientSaveConfirmation = useCallback((message: string) => {
    setSaveConfirmation(message);
    if (saveConfirmTimerRef.current !== null) {
      window.clearTimeout(saveConfirmTimerRef.current);
    }
    saveConfirmTimerRef.current = window.setTimeout(() => {
      setSaveConfirmation(null);
      saveConfirmTimerRef.current = null;
    }, 2800);
  }, []);

  const persistActiveProject = useCallback(
    (
      isManual: boolean,
      overrides?: {
        id?: string;
        name?: string;
        createdAt?: number;
        videoMeta?: ProjectVideoMetadata | null;
        lastExportedAt?: number;
        exportConfig?: ExportConfig;
      }
    ): Promise<boolean> => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const seq = ++saveSeqRef.current;
      const snapshot = buildCurrentProjectSnapshot(overrides);
      setSaveState('saving');

      const run = async (): Promise<boolean> => {
        // Never allow an older queued autosave to overwrite a newer project/undo state
        if (seq !== saveSeqRef.current) {
          return false;
        }
        const res = await saveProject(snapshot);

        // If a newer edit/undo/redo happened while this IndexedDB transaction was in flight, do not clobber newer UI status
        if (seq !== saveSeqRef.current) {
          return res.ok;
        }

        if (res.ok && res.project) {
          setActiveProjectIdState(res.project.id);
          setProjectCreatedAt(res.project.createdAt);
          setLastSavedAt(res.project.updatedAt);
          setSaveState('saved');
          setSaveError(null);
          setIsQuotaError(false);
          if (isManual) {
            showTransientSaveConfirmation(`Saved "${res.project.name}" locally`);
          }
          const updatedList = await listProjects('updatedAt');
          if (seq === saveSeqRef.current) {
            setSavedProjects(updatedList);
          }
          return true;
        }

        setSaveState('error');
        setIsQuotaError(Boolean(res.isQuotaError));
        setSaveError(
          res.error || 'Could not save project to local storage. Export a JSON backup to keep your edits.'
        );
        return false;
      };

      const chained = saveChainRef.current.then(run, run);
      saveChainRef.current = chained;
      return chained;
    },
    [buildCurrentProjectSnapshot, showTransientSaveConfirmation]
  );

  const applyLoadedProject = useCallback(
    (
      project: CaptionProject,
      options?: {
        keepCurrentVideo?: boolean;
        overrideAspectRatio?: ExportAspectRatio;
        overridePresetId?: string;
        notice?: string;
      }
    ) => {
      flushDebouncedBatch();
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      // Invalidate any stale in-flight save from the previous project
      saveSeqRef.current++;

      if (!options?.keepCurrentVideo) {
        whisperRef.current?.cancel();
        exportAbortRef.current?.abort();
        waveformAbortRef.current?.abort();
        audioEngineRef.current?.dispose();
        resumeCursorRef.current = null;
        setVideo((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return null;
        });
        setWaveform(EMPTY_WAVEFORM);
        setLiveAudioLevel(0);
        setIsPlaying(false);
        setTranscription({ status: 'idle', progress: 0, message: '' });
        setExportProgress({ status: 'idle', progress: 0, message: '' });
      }

      suppressNextDirtyRef.current = true;
      const restoredStyle = options?.overridePresetId
        ? { ...getPresetById(options.overridePresetId).style, horizontalOffset: 50 }
        : { horizontalOffset: 50, ...project.style };
      const restoredTracks = ensureTracks(project.tracks);
      const restoredSegments = Array.isArray(project.segments) ? project.segments : [];
      const restoredExportConfig: ExportConfig = {
        ...DEFAULT_EXPORT_CONFIG,
        ...(project.exportConfig ?? {}),
        ...(options?.overrideAspectRatio ? { aspectRatio: options.overrideAspectRatio } : {}),
      };
      const restoredAudioSettings = sanitizeAudioSettings(project.audioSettings);
      const restoredShowSafeGuides = Boolean(project.editorSettings?.showSafeGuides);
      const restoredPlaybackRate = project.editorSettings?.playbackRate ?? 1;
      const restoredActiveTrackId = project.editorSettings?.activeTrackId ?? 'primary';

      setActiveProjectIdState(project.id);
      setActiveProjectId(project.id);
      setProjectName(project.name);
      setProjectCreatedAt(project.createdAt);
      setExpectedVideoMeta(project.videoMeta ?? null);
      setLastExportedAt(project.lastExportedAt);
      setSelectedModel(project.transcription?.selectedModel ?? 'Xenova/whisper-tiny.en');
      setSelectedLanguage(project.transcription?.selectedLanguage ?? 'auto');
      setCurrentTime(project.editorSettings?.lastPlayheadTime ?? 0);
      setExportAdjustmentNotice(null);

      // Reset session history cleanly to the latest saved project snapshot
      history.reset({
        segments: restoredSegments,
        tracks: restoredTracks,
        style: restoredStyle,
        exportConfig: restoredExportConfig,
        audioSettings: restoredAudioSettings,
        showSafeGuides: restoredShowSafeGuides,
        playbackRate: restoredPlaybackRate,
        activeTrackId: restoredActiveTrackId,
      });

      setSelectedSegmentId(restoredSegments[0]?.id ?? null);
      setLastSavedAt(project.updatedAt);
      setSaveState('saved');
      setSaveError(null);
      setIsQuotaError(false);
      setHistoryFeedback(null);
      setReconnectNotice(options?.notice ?? null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flushDebouncedBatch]
  );

  // Restore requested project, active local project, or legacy IndexedDB draft on mount
  useEffect(() => {
    let active = true;
    isProjectReadyRef.current = false;

    const bootstrapProject = async () => {
      const projects = await listProjects('updatedAt');
      if (!active) return;
      setSavedProjects(projects);

      // Explicit "?new=1" navigation starts a clean project ready for a new video
      if (startNewProject) {
        const prefs = loadFontPreferences();
        const fresh = buildDefaultProject({
          existingNames: projects.map((p) => p.name),
          style: initialPresetId
            ? { ...getPresetById(initialPresetId).style, horizontalOffset: 50 }
            : prefs.lastTypography
            ? { ...CAPTION_PRESETS[0].style, horizontalOffset: 50, ...prefs.lastTypography }
            : undefined,
          exportConfig: initialAspectRatio
            ? { ...DEFAULT_EXPORT_CONFIG, aspectRatio: initialAspectRatio }
            : undefined,
        });
        suppressNextDirtyRef.current = true;
        setActiveProjectId(null);
        setActiveProjectIdState(null);
        setProjectName(fresh.name);
        setProjectCreatedAt(fresh.createdAt);
        setExpectedVideoMeta(null);
        setLastExportedAt(undefined);
        setLastSavedAt(null);
        setSaveState('idle');
        setSaveError(null);
        setReconnectNotice(null);
        setHistoryFeedback(null);
        history.reset({
          segments: [],
          tracks: fresh.tracks,
          style: fresh.style,
          exportConfig: fresh.exportConfig,
          audioSettings: sanitizeAudioSettings(fresh.audioSettings),
          showSafeGuides: false,
          playbackRate: 1,
          activeTrackId: 'primary',
        });
        isProjectReadyRef.current = true;
        return;
      }

      // 1) Explicit project ID from URL (?project=<id>)
      if (initialProjectId) {
        const target = await getProjectById(initialProjectId);
        if (!active) return;
        if (target) {
          applyLoadedProject(target, {
            overrideAspectRatio: initialAspectRatio,
            overridePresetId: initialPresetId,
          });
          isProjectReadyRef.current = true;
          return;
        }
      }

      // 2) Last active local project in IndexedDB
      const lastActiveId = getActiveProjectId();
      if (lastActiveId) {
        const activeProj = await getProjectById(lastActiveId);
        if (!active) return;
        if (activeProj) {
          applyLoadedProject(activeProj, {
            overrideAspectRatio: initialAspectRatio,
            overridePresetId: initialPresetId,
          });
          isProjectReadyRef.current = true;
          return;
        }
      }

      // 3) Seamless migration of legacy current-draft record if present
      const legacyDraft = await loadLocalDraft();
      if (!active) return;
      if (legacyDraft && (legacyDraft.segments?.length > 0 || legacyDraft.videoName)) {
        const migrated = normalizeToCaptionProject({
          ...legacyDraft,
          id: createProjectId(),
          name:
            legacyDraft.name ||
            (legacyDraft.videoName
              ? legacyDraft.videoName.replace(/\.[^/.]+$/, '')
              : 'Recovered Local Draft'),
        });
        await saveProject(migrated);
        if (!active) return;
        const refreshed = await listProjects('updatedAt');
        if (!active) return;
        setSavedProjects(refreshed);
        applyLoadedProject(migrated, {
          overrideAspectRatio: initialAspectRatio,
          overridePresetId: initialPresetId,
        });
        isProjectReadyRef.current = true;
        return;
      }

      // 4) Brand-new local project with saved typography preference
      const prefs = loadFontPreferences();
      const fresh = buildDefaultProject({
        existingNames: projects.map((p) => p.name),
      });
      suppressNextDirtyRef.current = true;
      setProjectName(fresh.name);
      setProjectCreatedAt(fresh.createdAt);
      setExpectedVideoMeta(null);
      setLastSavedAt(null);
      setSaveState('idle');
      if (!initialPresetId && prefs.lastTypography) {
        history.setTransient((prev) => ({
          ...prev,
          style: {
            ...prev.style,
            ...prefs.lastTypography,
          },
        }));
      }
      isProjectReadyRef.current = true;
    };

    void bootstrapProject();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProjectId, startNewProject, initialPresetId, initialAspectRatio]);

  useEffect(() => {
    if (initialPresetId) {
      history.setTransient((prev) => ({
        ...prev,
        style: {
          ...getPresetById(initialPresetId).style,
          verticalOffset: prev.style.verticalOffset,
          horizontalOffset: prev.style.horizontalOffset ?? 50,
        },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPresetId]);

  useEffect(() => {
    if (initialAspectRatio) {
      history.setTransient((prev) => ({
        ...prev,
        exportConfig: {
          ...prev.exportConfig,
          aspectRatio: initialAspectRatio,
        },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAspectRatio]);

  // Keep HTMLVideoElement playbackRate synced after Undo/Redo without interrupting playback
  useEffect(() => {
    if (videoRef.current && videoRef.current.playbackRate !== playbackRate) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Keep live Web Audio gain synced whenever audioSettings, video, or undo/redo state changes
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !video) return;
    getAudioEngine().syncGain(
      vid,
      vid.currentTime,
      video.duration || vid.duration || 0,
      audioSettings,
      false
    );
  }, [audioSettings, getAudioEngine, video]);

  // Reconcile selectedSegmentId if Undo/Redo removed the currently selected caption
  useEffect(() => {
    if (selectedSegmentId && !segments.some((s) => s.id === selectedSegmentId)) {
      setSelectedSegmentId(null);
    }
  }, [segments, selectedSegmentId]);

  // Automatic local IndexedDB saving with unsaved-changes indicator
  useEffect(() => {
    if (!isProjectReadyRef.current) return;
    if (suppressNextDirtyRef.current) {
      suppressNextDirtyRef.current = false;
      return;
    }

    // Only persist once the user has loaded a video, created captions, or opened/created a saved project
    const hasMeaningfulProject =
      Boolean(activeProjectId) || Boolean(video) || segments.length > 0 || Boolean(expectedVideoMeta);
    if (!hasMeaningfulProject) return;

    setSaveState('unsaved');
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void persistActiveProject(false);
    }, 800);

    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [
    activeProjectId,
    projectName,
    segments,
    tracks,
    style,
    exportConfig,
    audioSettings,
    selectedModel,
    selectedLanguage,
    transcription.detectedLanguage,
    showSafeGuides,
    playbackRate,
    activeTrackId,
    lastExportedAt,
    video,
    expectedVideoMeta,
    persistActiveProject,
  ]);

  // Track latest video Blob URL & active async operation guards
  const videoUrlRef = useRef<string | null>(null);
  const isTranscribingRef = useRef(false);
  const isExportingRef = useRef(false);

  useEffect(() => {
    videoUrlRef.current = video?.url ?? null;
  }, [video?.url]);

  // Cleanup workers, timers, Web Audio resources, active Blob URLs, and aborts on unmount
  useEffect(() => {
    return () => {
      if (debouncedBatchTimerRef.current !== null) {
        window.clearTimeout(debouncedBatchTimerRef.current);
      }
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      if (saveConfirmTimerRef.current !== null) {
        window.clearTimeout(saveConfirmTimerRef.current);
      }
      if (historyFeedbackTimerRef.current !== null) {
        window.clearTimeout(historyFeedbackTimerRef.current);
      }
      if (videoUrlRef.current) {
        try {
          URL.revokeObjectURL(videoUrlRef.current);
        } catch {
          // ignore
        }
        videoUrlRef.current = null;
      }
      whisperRef.current?.dispose();
      exportAbortRef.current?.abort();
      waveformAbortRef.current?.abort();
      audioEngineRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const url = exportProgress.outputUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [exportProgress.outputUrl]);

  // Observe center stage container size so any aspect ratio (including 9:21 and 21:9) auto-fits cleanly
  useEffect(() => {
    const el = stageViewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        // Reserve modest breathing room for canvas border + dimension footer line
        const padX = rect.width < 420 ? 16 : 28;
        const padY = rect.height < 260 ? 28 : 42;
        setStageViewportSize({
          width: Math.max(80, Math.floor(rect.width - padX)),
          height: Math.max(100, Math.floor(rect.height - padY)),
        });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    video,
    viewportTier,
    leftPanelCollapsed,
    rightPanelCollapsed,
    tabletInspectorCollapsed,
    mobileSheet,
    mobileSheetExpanded,
    isFullscreen,
  ]);

  // Compute exact pixel dimensions of the live preview box inside the center stage
  const targetAspectRatio = useMemo(() => {
    if (!video) return 16 / 9;
    return resolveAspectRatioValue(
      exportConfig.aspectRatio,
      video.width,
      video.height,
      exportConfig.customWidth,
      exportConfig.customHeight
    );
  }, [
    video,
    exportConfig.aspectRatio,
    exportConfig.customWidth,
    exportConfig.customHeight,
  ]);

  const previewBoxDims = useMemo(() => {
    const availW = Math.max(80, stageViewportSize.width);
    const availH = Math.max(100, stageViewportSize.height);
    const containerRatio = availW / availH;

    let width: number;
    let height: number;
    if (targetAspectRatio >= containerRatio) {
      width = availW;
      height = Math.round(availW / targetAspectRatio);
    } else {
      height = availH;
      width = Math.round(availH * targetAspectRatio);
    }

    return {
      width: Math.max(64, Math.min(availW, width)),
      height: Math.max(64, Math.min(availH, height)),
    };
  }, [stageViewportSize, targetAspectRatio]);

  const outputPixelDims = useMemo(() => {
    if (!video) return { width: 1920, height: 1080 };
    return computeTargetDimensions(
      video.width,
      video.height,
      exportConfig.resolution,
      exportConfig.aspectRatio,
      exportConfig.customWidth,
      exportConfig.customHeight
    );
  }, [video, exportConfig]);

  // Unified live Canvas 2D compositor (Video Framing + Safe-Area Captions + Guides)
  // Renders identically to the Video Export Engine for 100% WYSIWYG accuracy.
  const drawCompositeFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const vid = videoRef.current;
    if (!canvas || !vid) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.max(2, Math.round(previewBoxDims.width * dpr));
    const targetH = Math.max(2, Math.round(previewBoxDims.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (vid.readyState >= 2) {
      drawVideoFrameWithFraming(
        ctx,
        vid,
        vid.videoWidth || video?.width || targetW,
        vid.videoHeight || video?.height || targetH,
        canvas.width,
        canvas.height,
        exportConfig.fitMode,
        exportConfig.backgroundColor,
        exportConfig.blurIntensity
      );
    } else {
      ctx.fillStyle =
        exportConfig.fitMode === 'contain-color' ? exportConfig.backgroundColor : '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const now = vid.currentTime;
    if (exportConfig.includeCaptions) {
      renderMultiTrackCaptionsToCanvas(
        ctx,
        canvas.width,
        canvas.height,
        segments,
        tracks,
        style,
        now
      );
    }

    if (showSafeGuides || isDraggingCaption) {
      drawSafeAreaGuides(ctx, canvas.width, canvas.height);
    }
  }, [
    previewBoxDims.width,
    previewBoxDims.height,
    video?.width,
    video?.height,
    exportConfig.fitMode,
    exportConfig.backgroundColor,
    exportConfig.blurIntensity,
    exportConfig.includeCaptions,
    segments,
    tracks,
    style,
    showSafeGuides,
    isDraggingCaption,
    fontRevision,
  ]);

  // Single-frame redraw when paused (seeking, styling, font, or aspect-ratio edits)
  useEffect(() => {
    if (!isPlaying) {
      drawCompositeFrame();
      setLiveAudioLevel(0);
    }
  }, [isPlaying, currentTime, drawCompositeFrame]);

  // Continuous 60fps playback loop without tearing down on every currentTime tick
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      drawCompositeFrame();
      const vid = videoRef.current;
      if (vid && !vid.paused && !vid.ended) {
        const engine = getAudioEngine();
        engine.syncGain(vid, vid.currentTime, video?.duration || vid.duration || 0, audioSettings, false);

        const nowMs = performance.now();
        if (nowMs - lastMeterUpdateRef.current >= 65) {
          lastMeterUpdateRef.current = nowMs;
          setLiveAudioLevel(engine.getLiveOutputLevel());
        }

        // Passive silent-video detection after 0.45s of playback when metadata couldn't detect audioTracks upfront
        if (video && video.hasAudio === undefined && vid.currentTime > 0.45) {
          const vExt = vid as HTMLVideoElement & {
            mozHasAudio?: boolean;
            webkitAudioDecodedByteCount?: number;
            audioTracks?: { length: number };
          };
          if (typeof vExt.mozHasAudio === 'boolean') {
            setVideo((prev) => (prev ? { ...prev, hasAudio: vExt.mozHasAudio } : prev));
          } else if (vExt.audioTracks && typeof vExt.audioTracks.length === 'number') {
            setVideo((prev) =>
              prev ? { ...prev, hasAudio: vExt.audioTracks!.length > 0 } : prev
            );
          } else if (typeof vExt.webkitAudioDecodedByteCount === 'number') {
            setVideo((prev) =>
              prev ? { ...prev, hasAudio: vExt.webkitAudioDecodedByteCount! > 0 } : prev
            );
          }
        }

        setCurrentTime(vid.currentTime);
        rafId = requestAnimationFrame(tick);
      } else {
        setLiveAudioLevel(0);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [audioSettings, drawCompositeFrame, getAudioEngine, isPlaying, video]);

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Passive real source FPS detection during playback via requestVideoFrameCallback
  useEffect(() => {
    const vid = videoRef.current as (HTMLVideoElement & {
      requestVideoFrameCallback?: (
        cb: (now: number, meta: { mediaTime: number; presentedFrames: number }) => void
      ) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    }) | null;
    if (!vid || !video || video.detectedFps || !isPlaying || !vid.requestVideoFrameCallback) {
      return;
    }

    let handle = 0;
    let firstMediaTime: number | null = null;
    let firstFrames = 0;
    let cancelled = false;

    const sample = (_now: number, meta: { mediaTime: number; presentedFrames: number }) => {
      if (cancelled) return;
      if (firstMediaTime === null) {
        firstMediaTime = meta.mediaTime;
        firstFrames = meta.presentedFrames;
        handle = vid.requestVideoFrameCallback!(sample);
        return;
      }
      const dt = meta.mediaTime - firstMediaTime;
      const df = meta.presentedFrames - firstFrames;
      if (dt >= 0.45 && df >= 8) {
        const rawFps = df / dt;
        const standards = [24, 25, 30, 50, 60];
        let snapped = Math.round(rawFps);
        for (const s of standards) {
          if (Math.abs(rawFps - s) <= 1.6) {
            snapped = s;
            break;
          }
        }
        if (snapped >= 15 && snapped <= 60) {
          setVideo((prev) => (prev && !prev.detectedFps ? { ...prev, detectedFps: snapped } : prev));
        }
        return;
      }
      handle = vid.requestVideoFrameCallback!(sample);
    };

    handle = vid.requestVideoFrameCallback(sample);
    return () => {
      cancelled = true;
      if (handle && vid.cancelVideoFrameCallback) {
        vid.cancelVideoFrameCallback(handle);
      }
    };
  }, [isPlaying, video]);

  const startWaveformExtraction = useCallback((meta: VideoMetadata) => {
    waveformAbortRef.current?.abort();
    const wfController = new AbortController();
    waveformAbortRef.current = wfController;
    void generateAudioWaveform(meta.file, meta.duration, wfController.signal, (data) => {
      if (!wfController.signal.aborted) {
        setWaveform(data);
        if (data.status === 'ready' && data.peaks.length > 0) {
          let hasEnergy = false;
          for (let i = 0; i < data.peaks.length; i++) {
            if (data.peaks[i] > 0.0001) {
              hasEnergy = true;
              break;
            }
          }
          if (hasEnergy) {
            setVideo((prev) =>
              prev && prev.url === meta.url && prev.hasAudio === undefined
                ? { ...prev, hasAudio: true }
                : prev
            );
          }
        }
      }
    });
  }, []);

  const handleVideoLoaded = useCallback(
    (meta: VideoMetadata) => {
      whisperRef.current?.cancel();
      exportAbortRef.current?.abort();
      resumeCursorRef.current = null;
      setVideo((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return meta;
      });
      setCurrentTime(0);
      setIsPlaying(false);
      setTranscription({ status: 'idle', progress: 0, message: '' });
      setExportProgress({ status: 'idle', progress: 0, message: '' });
      setReconnectNotice(null);

      const nextVideoMeta = toProjectVideoMeta(meta);
      setExpectedVideoMeta(nextVideoMeta);

      let nextId = activeProjectId;
      let nextName = projectName;
      let nextCreatedAt = projectCreatedAt;
      if (!nextId) {
        const fresh = buildDefaultProject({
          existingNames: savedProjects.map((p) => p.name),
          videoMeta: nextVideoMeta,
        });
        nextId = fresh.id;
        nextName = fresh.name;
        nextCreatedAt = fresh.createdAt;
        setActiveProjectIdState(nextId);
        setProjectName(nextName);
        setProjectCreatedAt(nextCreatedAt);
      } else if (/^Untitled Project \d+$/i.test(projectName.trim()) && segments.length === 0) {
        const derived = meta.name.replace(/\.[^/.]+$/, '').trim();
        if (derived) {
          nextName = derived;
          setProjectName(derived);
        }
      }

      const candidateExportConfig: ExportConfig = {
        ...exportConfig,
        aspectRatio: initialAspectRatio ?? (segments.length > 0 ? exportConfig.aspectRatio : 'original'),
        customWidth: meta.width,
        customHeight: meta.height,
      };
      const { config: resolvedSafeConfig, adjustmentNotice } = sanitizeExportConfigForDevice(
        meta,
        candidateExportConfig
      );
      setExportAdjustmentNotice(adjustmentNotice);
      history.setTransient((prev) => ({
        ...prev,
        exportConfig: resolvedSafeConfig,
      }));

      startWaveformExtraction(meta);

      // Immediately save newly initialized project so it appears in My Projects right away
      void persistActiveProject(false, {
        id: nextId,
        name: nextName,
        createdAt: nextCreatedAt,
        videoMeta: nextVideoMeta,
        exportConfig: resolvedSafeConfig,
      });
    },
    [
      activeProjectId,
      exportConfig,
      history,
      initialAspectRatio,
      persistActiveProject,
      projectCreatedAt,
      projectName,
      savedProjects,
      segments.length,
      startWaveformExtraction,
    ]
  );

  // Reconnect original video to an already-restored project WITHOUT losing captions, tracks, styles, or aspect ratio
  const handleReconnectVideo = useCallback(
    (meta: VideoMetadata) => {
      whisperRef.current?.cancel();
      exportAbortRef.current?.abort();
      resumeCursorRef.current = null;

      const prevExpected = expectedVideoMeta;
      setVideo((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return meta;
      });
      setIsPlaying(false);
      setCurrentTime((prevTime) => Math.min(prevTime, Math.max(0, meta.duration - 0.05)));
      setTranscription({ status: 'idle', progress: 0, message: '' });
      setExportProgress({ status: 'idle', progress: 0, message: '' });

      const { config: resolvedSafeConfig, adjustmentNotice } = sanitizeExportConfigForDevice(
        meta,
        exportConfig
      );
      setExportAdjustmentNotice(adjustmentNotice);
      history.setTransient((prev) => ({
        ...prev,
        exportConfig: resolvedSafeConfig,
      }));

      const nextVideoMeta = toProjectVideoMeta(meta);
      setExpectedVideoMeta(nextVideoMeta);

      if (prevExpected) {
        const nameMismatch = prevExpected.name && prevExpected.name !== meta.name;
        const durationMismatch =
          prevExpected.duration > 0 && Math.abs(prevExpected.duration - meta.duration) > 2;
        if (nameMismatch || durationMismatch) {
          setReconnectNotice(
            `Connected "${meta.name}". All ${segments.length} saved captions, timeline edits, and styles were preserved — review timing if this is a different cut.`
          );
        } else {
          setReconnectNotice(
            `Reconnected "${meta.name}" — your captions, styles, and timeline were restored.`
          );
        }
      }

      startWaveformExtraction(meta);

      void persistActiveProject(false, {
        videoMeta: nextVideoMeta,
        exportConfig: resolvedSafeConfig,
      });
    },
    [
      expectedVideoMeta,
      exportConfig,
      history,
      persistActiveProject,
      segments.length,
      startWaveformExtraction,
    ]
  );

  const handleRemoveVideo = useCallback(() => {
    whisperRef.current?.cancel();
    exportAbortRef.current?.abort();
    waveformAbortRef.current?.abort();
    audioEngineRef.current?.dispose();
    resumeCursorRef.current = null;
    setVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setWaveform(EMPTY_WAVEFORM);
    setLiveAudioLevel(0);
    setIsPlaying(false);
    setCurrentTime(0);
    setTranscription({ status: 'idle', progress: 0, message: '' });
    setExportProgress({ status: 'idle', progress: 0, message: '' });
  }, []);

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const engine = getAudioEngine();
    if (vid.paused || vid.ended) {
      engine.ensureConnected(vid);
      engine.resumeIfNeeded();
      engine.syncGain(vid, vid.currentTime, video?.duration || vid.duration || 0, audioSettings, true);
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [audioSettings, getAudioEngine, video?.duration]);

  const seekTo = useCallback(
    (time: number) => {
      const vid = videoRef.current;
      const clamped = Math.max(0, Math.min(video?.duration || 3600, time));
      setCurrentTime(clamped);
      if (vid) {
        vid.currentTime = clamped;
        getAudioEngine().syncGain(
          vid,
          clamped,
          video?.duration || vid.duration || 0,
          audioSettings,
          true
        );
      }
    },
    [audioSettings, getAudioEngine, video?.duration]
  );

  const stepFrame = useCallback(
    (frames: number) => {
      const vid = videoRef.current;
      if (vid && !vid.paused) {
        vid.pause();
      }
      seekTo(currentTime + frames * FRAME_STEP_SECONDS);
    },
    [currentTime, seekTo]
  );

  const jumpAdjacentSubtitle = useCallback(
    (direction: 'prev' | 'next') => {
      const target = findAdjacentSegment(segments, currentTime, direction, 'all');
      if (!target) return;
      seekTo(target.start);
      setSelectedSegmentId(target.id);
    },
    [segments, currentTime, seekTo]
  );

  const handleStyleChange = useCallback(
    (nextStyle: CaptionStyle) => {
      const info = describeStyleChange(style, nextStyle);
      if (info.immediate) {
        flushDebouncedBatch();
        history.commit((prev) => ({ ...prev, style: nextStyle }), { label: info.label });
      } else {
        applyDebouncedDocUpdate((prev) => ({ ...prev, style: nextStyle }), {
          label: info.label,
          groupKey: info.groupKey,
          delayMs: 360,
        });
      }
    },
    [style, flushDebouncedBatch, history, applyDebouncedDocUpdate]
  );

  const handleExportConfigChange = useCallback(
    (updater: ExportConfig | ((prev: ExportConfig) => ExportConfig)) => {
      setExportAdjustmentNotice(null);
      const nextCfg =
        typeof updater === 'function' ? updater(exportConfig) : updater;
      const info = describeExportConfigChange(exportConfig, nextCfg);
      if (info.immediate) {
        flushDebouncedBatch();
        history.commit((prev) => ({ ...prev, exportConfig: nextCfg }), { label: info.label });
      } else {
        applyDebouncedDocUpdate((prev) => ({ ...prev, exportConfig: nextCfg }), {
          label: info.label,
          groupKey: info.groupKey,
          delayMs: 360,
        });
      }
    },
    [exportConfig, flushDebouncedBatch, history, applyDebouncedDocUpdate]
  );

  const handleToggleSafeGuides = useCallback(() => {
    flushDebouncedBatch();
    history.commit(
      (prev) => ({ ...prev, showSafeGuides: !prev.showSafeGuides }),
      { label: 'Toggle safe-area guides' }
    );
  }, [flushDebouncedBatch, history]);

  const handleSelectTrack = useCallback(
    (trackId: string) => {
      if (trackId === activeTrackId) return;
      flushDebouncedBatch();
      history.commit((prev) => ({ ...prev, activeTrackId: trackId }), {
        label: 'Switch active track',
      });
    },
    [activeTrackId, flushDebouncedBatch, history]
  );

  // Interactive Pointer Drag to Reposition Captions directly on the preview frame (desktop & mobile)
  const updateCaptionPositionFromPointer = (clientX: number, clientY: number) => {
    const box = frameBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawXPct = ((clientX - rect.left) / rect.width) * 100;
    const rawYPct = ((clientY - rect.top) / rect.height) * 100;

    // Clamp cleanly within safe-area editable bounds and magnetically snap horizontal center
    let nextX = Math.max(15, Math.min(85, Math.round(rawXPct)));
    if (Math.abs(nextX - 50) <= 3) nextX = 50;
    const nextY = Math.max(10, Math.min(90, Math.round(rawYPct)));

    const position: CaptionStyle['position'] =
      nextY < 34 ? 'top' : nextY > 66 ? 'bottom' : 'middle';

    history.setTransient((prev) => ({
      ...prev,
      style: {
        ...prev.style,
        verticalOffset: nextY,
        horizontalOffset: nextX,
        position,
      },
    }));
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.moved && dist >= 6) {
      drag.moved = true;
      setIsDraggingCaption(true);
      flushDebouncedBatch();
      history.beginBatch('Reposition captions', 'stage:drag');
    }

    if (drag.moved) {
      updateCaptionPositionFromPointer(e.clientX, e.clientY);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasDrag = drag.moved;
    dragStartRef.current = null;
    setIsDraggingCaption(false);

    if (wasDrag) {
      history.endBatch('Reposition captions');
    } else {
      togglePlay();
    }
  };

  const handleChangeAudioSettings = useCallback(
    (
      nextOrUpdater: AudioSettings | ((prev: AudioSettings) => AudioSettings),
      options?: { immediate?: boolean; label?: string; groupKey?: string }
    ) => {
      const computeNext = (prevAudio: AudioSettings) =>
        sanitizeAudioSettings(
          typeof nextOrUpdater === 'function' ? nextOrUpdater(prevAudio) : nextOrUpdater
        );

      const nextAudio = computeNext(audioSettings);
      const vid = videoRef.current;
      if (vid) {
        const engine = getAudioEngine();
        // Connect Web Audio on user audio slider/button gesture so 0–200% boost & fades preview live
        engine.ensureConnected(vid);
        engine.resumeIfNeeded();
        engine.syncGain(vid, vid.currentTime, video?.duration || vid.duration || 0, nextAudio, false);
      }

      const immediate = options?.immediate ?? true;
      const label = options?.label ?? 'Adjust audio settings';
      if (immediate) {
        flushDebouncedBatch();
        history.commit(
          (prev) => ({
            ...prev,
            audioSettings: computeNext(prev.audioSettings),
          }),
          { label }
        );
      } else {
        applyDebouncedDocUpdate(
          (prev) => ({
            ...prev,
            audioSettings: computeNext(prev.audioSettings),
          }),
          { label, groupKey: options?.groupKey ?? 'audio:adjust' }
        );
      }
    },
    [applyDebouncedDocUpdate, audioSettings, flushDebouncedBatch, getAudioEngine, history, video?.duration]
  );

  const handleResetAudio = useCallback(() => {
    handleChangeAudioSettings(
      { ...DEFAULT_AUDIO_SETTINGS },
      { immediate: true, label: 'Reset audio to original' }
    );
  }, [handleChangeAudioSettings]);

  const handleTransportVolumeChange = useCallback(
    (nextVolumePercent: number) => {
      const clamped = Math.round(Math.max(0, Math.min(200, nextVolumePercent)));
      handleChangeAudioSettings(
        (prev) => ({
          ...prev,
          volume: clamped,
          muted: clamped === 0,
          originalAudioEnabled: clamped > 0 ? true : prev.originalAudioEnabled,
        }),
        { immediate: false, label: 'Adjust audio volume', groupKey: 'audio:volume' }
      );
    },
    [handleChangeAudioSettings]
  );

  const toggleMute = useCallback(() => {
    handleChangeAudioSettings(
      (prev) => {
        if (!prev.originalAudioEnabled) {
          return { ...prev, originalAudioEnabled: true, muted: false, volume: prev.volume || 100 };
        }
        if (prev.muted || prev.volume === 0) {
          return { ...prev, muted: false, volume: prev.volume === 0 ? 100 : prev.volume };
        }
        return { ...prev, muted: true };
      },
      {
        immediate: true,
        label: audioSettings.muted || audioSettings.volume === 0 ? 'Unmute audio' : 'Mute audio',
      }
    );
  }, [audioSettings.muted, audioSettings.volume, handleChangeAudioSettings]);

  const handlePreviewFadeIn = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !video) return;
    const engine = getAudioEngine();
    engine.ensureConnected(vid);
    engine.resumeIfNeeded();
    vid.currentTime = 0;
    setCurrentTime(0);
    engine.syncGain(vid, 0, video.duration || vid.duration || 0, audioSettings, true);
    vid.play().catch(() => {});
  }, [audioSettings, getAudioEngine, video]);

  const handlePreviewFadeOut = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !video) return;
    const dur = video.duration || vid.duration || 0;
    const { fadeOutStart } = resolveEffectiveFades(audioSettings, dur);
    const startSec = Math.max(0, Math.min(dur - 0.4, fadeOutStart - 1.2));
    const engine = getAudioEngine();
    engine.ensureConnected(vid);
    engine.resumeIfNeeded();
    vid.currentTime = startSec;
    setCurrentTime(startSec);
    engine.syncGain(vid, startSec, dur, audioSettings, true);
    vid.play().catch(() => {});
  }, [audioSettings, getAudioEngine, video]);

  const openAudioPanel = useCallback(() => {
    setLeftTab('audio');
    if (viewportTier === 'mobile') {
      setMobileSheet('audio');
    } else if (viewportTier === 'tablet') {
      setTabletInspectorGroup('left');
      setTabletInspectorCollapsed(false);
    } else {
      setLeftPanelCollapsed(false);
    }
  }, [viewportTier]);

  const cycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(playbackRate);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    flushDebouncedBatch();
    history.commit((prev) => ({ ...prev, playbackRate: next }), {
      label: `Change playback speed (${next}×)`,
    });
    if (videoRef.current) {
      videoRef.current.playbackRate = next;
    }
  };

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleUndo = useCallback(() => {
    if (debouncedBatchTimerRef.current !== null) {
      window.clearTimeout(debouncedBatchTimerRef.current);
      debouncedBatchTimerRef.current = null;
      debouncedBatchGroupRef.current = null;
    }
    const undoneLabel = history.undo();
    if (undoneLabel) {
      showTransientHistoryFeedback(`Undid "${undoneLabel}"`);
    }
  }, [history, showTransientHistoryFeedback]);

  const handleRedo = useCallback(() => {
    if (debouncedBatchTimerRef.current !== null) {
      window.clearTimeout(debouncedBatchTimerRef.current);
      debouncedBatchTimerRef.current = null;
      debouncedBatchGroupRef.current = null;
    }
    const redoneLabel = history.redo();
    if (redoneLabel) {
      showTransientHistoryFeedback(`Redid "${redoneLabel}"`);
    }
  }, [history, showTransientHistoryFeedback]);

  const handleAddSegment = useCallback(
    (trackId?: string) => {
      flushDebouncedBatch();
      const targetTrackId = trackId || activeTrackId || 'primary';
      let createdId: string | null = null;
      history.commit(
        (prev) => {
          const res = createSegmentOnTrack(
            prev.segments,
            prev.tracks,
            targetTrackId,
            currentTime,
            video?.duration || currentTime + 60
          );
          createdId = res.createdId;
          if (!res.createdId) return prev;
          return { ...prev, segments: res.segments };
        },
        { label: 'Add caption' }
      );
      if (createdId) {
        setSelectedSegmentId(createdId);
        setLeftTab('subtitles');
      }
    },
    [flushDebouncedBatch, activeTrackId, history, currentTime, video?.duration]
  );

  const handleUpdateSegment = useCallback(
    (id: string, patch: Partial<CaptionSegment>) => {
      const isTimingChange = 'start' in patch || 'end' in patch;
      const isTextChange = 'text' in patch;
      applyDebouncedDocUpdate(
        (prev) => {
          const target = prev.segments.find((s) => s.id === id);
          if (!target) return prev;
          const track = prev.tracks.find((t) => t.id === getSegmentTrackId(target));
          if (track?.locked) return prev;
          return {
            ...prev,
            segments: sortSegments(
              prev.segments.map((seg) => (seg.id === id ? { ...seg, ...patch } : seg))
            ),
          };
        },
        {
          label: isTimingChange && !isTextChange ? 'Adjust caption timing' : 'Edit caption text',
          groupKey: `${isTimingChange && !isTextChange ? 'seg-time' : 'seg-text'}:${id}`,
          delayMs: isTextChange ? 550 : 380,
        }
      );
    },
    [applyDebouncedDocUpdate]
  );

  const handleInlineEditSegmentText = useCallback(
    (segmentId: string, nextText: string) => {
      flushDebouncedBatch();
      history.commit(
        (prev) => {
          const target = prev.segments.find((s) => s.id === segmentId);
          if (!target || target.text === nextText) return prev;
          const track = prev.tracks.find((t) => t.id === getSegmentTrackId(target));
          if (track?.locked) return prev;
          const patch = syncSegmentTextEdit(target, nextText);
          return {
            ...prev,
            segments: prev.segments.map((s) => (s.id === segmentId ? { ...s, ...patch } : s)),
          };
        },
        { label: 'Edit caption text' }
      );
    },
    [flushDebouncedBatch, history]
  );

  const handleUpdateWord = useCallback(
    (
      segmentId: string,
      wordId: string,
      patch: {
        text?: string;
        start?: number;
        end?: number;
        customColor?: string;
        emphasized?: boolean;
      }
    ) => {
      const label =
        'customColor' in patch
          ? 'Change word color'
          : 'emphasized' in patch
          ? 'Toggle word emphasis'
          : 'start' in patch || 'end' in patch
          ? 'Adjust word timing'
          : 'Edit word';
      applyDebouncedDocUpdate(
        (prev) => {
          const target = prev.segments.find((s) => s.id === segmentId);
          if (!target) return prev;
          const track = prev.tracks.find((t) => t.id === getSegmentTrackId(target));
          if (track?.locked) return prev;
          return {
            ...prev,
            segments: sortSegments(
              prev.segments.map((seg) =>
                seg.id === segmentId ? updateWordInSegment(seg, wordId, patch) : seg
              )
            ),
          };
        },
        {
          label,
          groupKey: `word:${segmentId}:${wordId}`,
          delayMs: 500,
        }
      );
    },
    [applyDebouncedDocUpdate]
  );

  const handleSplitSegment = useCallback(
    (segmentId: string, splitWordIndex?: number) => {
      flushDebouncedBatch();
      let createdId: string | null = null;
      history.commit(
        (prev) => {
          const idx = prev.segments.findIndex((s) => s.id === segmentId);
          if (idx === -1) return prev;
          const track = prev.tracks.find((t) => t.id === getSegmentTrackId(prev.segments[idx]));
          if (track?.locked) return prev;
          const result = splitCaptionSegment(prev.segments[idx], {
            splitWordIndex,
            playheadTime: currentTime,
          });
          if (!result) return prev;
          const [segA, segB] = result;
          createdId = segB.id;
          const next = [...prev.segments];
          next.splice(idx, 1, segA, segB);
          return { ...prev, segments: sortSegments(next) };
        },
        { label: 'Split caption' }
      );
      if (createdId) {
        setSelectedSegmentId(createdId);
      }
    },
    [flushDebouncedBatch, history, currentTime]
  );

  const handleMergeWithNext = useCallback(
    (segmentId: string) => {
      flushDebouncedBatch();
      history.commit(
        (prev) => {
          const nextSegments = mergeSegmentWithNextOnTrack(prev.segments, prev.tracks, segmentId);
          if (nextSegments === prev.segments) return prev;
          return { ...prev, segments: nextSegments };
        },
        { label: 'Merge captions' }
      );
    },
    [flushDebouncedBatch, history]
  );

  const handleDuplicateSegment = useCallback(
    (segmentId: string) => {
      flushDebouncedBatch();
      let dupId: string | null = null;
      history.commit(
        (prev) => {
          const res = duplicateSegmentOnTimeline(
            prev.segments,
            prev.tracks,
            segmentId,
            video?.duration || 3600
          );
          if (!res.duplicatedId) return prev;
          dupId = res.duplicatedId;
          return { ...prev, segments: res.segments };
        },
        { label: 'Duplicate caption' }
      );
      if (dupId) {
        setSelectedSegmentId(dupId);
      }
    },
    [flushDebouncedBatch, history, video?.duration]
  );

  const handleSelectSingleSegment = useCallback((id: string | null) => {
    setSelectedSegmentId(id);
    setSelectedSegmentIds(id ? [id] : []);
  }, []);

  const handleDeleteSegment = useCallback(
    (id: string) => {
      flushDebouncedBatch();
      let deleted = false;
      history.commit(
        (prev) => {
          const target = prev.segments.find((s) => s.id === id);
          if (!target) return prev;
          const track = prev.tracks.find((t) => t.id === getSegmentTrackId(target));
          if (track?.locked) return prev;
          deleted = true;
          return { ...prev, segments: prev.segments.filter((seg) => seg.id !== id) };
        },
        { label: 'Delete caption' }
      );
      if (deleted) {
        setSelectedSegmentId((prev) => (prev === id ? null : prev));
        setSelectedSegmentIds((prev) => prev.filter((item) => item !== id));
      }
    },
    [flushDebouncedBatch, history]
  );

  const handleDeleteSelectedSegments = useCallback(() => {
    const idsToDelete =
      selectedSegmentIds.length > 0
        ? selectedSegmentIds
        : selectedSegmentId
        ? [selectedSegmentId]
        : [];
    if (idsToDelete.length === 0) return;
    if (idsToDelete.length === 1) {
      handleDeleteSegment(idsToDelete[0]);
      return;
    }

    flushDebouncedBatch();
    const idSet = new Set(idsToDelete);
    let removedCount = 0;
    history.commit(
      (prev) => {
        const lockedIds = new Set(prev.tracks.filter((t) => t.locked).map((t) => t.id));
        const remaining = prev.segments.filter((seg) => {
          if (!idSet.has(seg.id)) return true;
          if (lockedIds.has(getSegmentTrackId(seg))) return true;
          removedCount++;
          return false;
        });
        if (removedCount === 0) return prev;
        return { ...prev, segments: remaining };
      },
      { label: `Delete ${idsToDelete.length} captions` }
    );
    if (removedCount > 0) {
      setSelectedSegmentId(null);
      setSelectedSegmentIds([]);
      showTransientHistoryFeedback(`Deleted ${removedCount} captions`);
    }
  }, [
    showTransientHistoryFeedback,
    flushDebouncedBatch,
    handleDeleteSegment,
    history,
    selectedSegmentId,
    selectedSegmentIds,
  ]);

  const handleSelectAllTimelineCaptions = useCallback(() => {
    if (segments.length === 0) return;
    const allIds = segments.map((s) => s.id);
    setSelectedSegmentIds(allIds);
    setSelectedSegmentId((prev) => (prev && allIds.includes(prev) ? prev : allIds[0]));
    showTransientHistoryFeedback(`Selected all ${allIds.length} captions`);
  }, [showTransientHistoryFeedback, segments]);

  const handleSelectAdjacentCaption = useCallback(
    (direction: 'prev' | 'next') => {
      if (segments.length === 0) return;
      const ordered = sortSegments(segments);
      let nextIdx = 0;

      if (selectedSegmentId) {
        const currentIdx = ordered.findIndex((s) => s.id === selectedSegmentId);
        if (currentIdx !== -1) {
          nextIdx =
            direction === 'prev'
              ? Math.max(0, currentIdx - 1)
              : Math.min(ordered.length - 1, currentIdx + 1);
        }
      } else {
        const adj = findAdjacentSegment(ordered, currentTime, direction, 'all');
        const idx = adj ? ordered.findIndex((s) => s.id === adj.id) : 0;
        nextIdx = idx >= 0 ? idx : 0;
      }

      const target = ordered[nextIdx];
      if (!target) return;
      setSelectedSegmentId(target.id);
      setSelectedSegmentIds([target.id]);
      history.setTransient((prev) => ({ ...prev, activeTrackId: getSegmentTrackId(target) }));
      timelineRef.current?.scrollSegmentIntoView(target.id);
    },
    [currentTime, history, segments, selectedSegmentId]
  );

  const handleNudgeSelectedCaption = useCallback(
    (deltaSec: number) => {
      const targetId =
        selectedSegmentId ??
        segments.find((s) => currentTime >= s.start && currentTime <= s.end)?.id ??
        null;
      if (!targetId) return;
      const maxDur = video?.duration || 3600;
      applyDebouncedDocUpdate(
        (prev) => {
          const target = prev.segments.find((s) => s.id === targetId);
          if (!target) return prev;
          const trackId = getSegmentTrackId(target);
          const nextSegments = moveSegmentOnTimeline(
            prev.segments,
            prev.tracks,
            targetId,
            trackId,
            Math.max(0, Number((target.start + deltaSec).toFixed(3))),
            maxDur
          );
          if (nextSegments === prev.segments) return prev;
          return { ...prev, segments: nextSegments };
        },
        {
          label: deltaSec < 0 ? 'Nudge caption earlier' : 'Nudge caption later',
          groupKey: `nudge-caption:${targetId}`,
          delayMs: 420,
        }
      );
      setSelectedSegmentId(targetId);
      setSelectedSegmentIds([targetId]);
    },
    [applyDebouncedDocUpdate, currentTime, segments, selectedSegmentId, video?.duration]
  );

  const handleEditSelectedCaption = useCallback(() => {
    const targetId =
      selectedSegmentId ??
      segments.find((s) => currentTime >= s.start && currentTime <= s.end)?.id ??
      segments[0]?.id ??
      null;
    if (!targetId) return;
    setSelectedSegmentId(targetId);
    setSelectedSegmentIds([targetId]);

    if (timelineHasFocusRef.current && timelineRef.current?.startInlineEdit(targetId)) {
      return;
    }

    setLeftTab('subtitles');
    if (viewportTier === 'mobile') {
      setMobileSheet('captions');
    } else if (viewportTier === 'tablet') {
      setTabletInspectorGroup('left');
      setTabletInspectorCollapsed(false);
    } else {
      setLeftPanelCollapsed(false);
    }
    setFocusEditRequest({ segmentId: targetId, nonce: Date.now() });
  }, [currentTime, segments, selectedSegmentId, viewportTier]);

  const handleCancelCurrentEditing = useCallback(() => {
    if (timelineRef.current?.cancelInlineEdit()) {
      return;
    }
    if (isEditingJumpTime) {
      setIsEditingJumpTime(false);
      return;
    }
    if (typeof document !== 'undefined') {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && isEditableTextTarget(activeEl)) {
        activeEl.blur();
        return;
      }
    }
    if (showShortcutsDialog) {
      setShowShortcutsDialog(false);
      return;
    }
    if (showFontSheet) {
      setShowFontSheet(false);
      return;
    }
    if (showProjectsModal) {
      setShowProjectsModal(false);
      return;
    }
    if (selectedSegmentIds.length > 1) {
      setSelectedSegmentIds(selectedSegmentId ? [selectedSegmentId] : []);
    }
  }, [
    isEditingJumpTime,
    selectedSegmentId,
    selectedSegmentIds.length,
    showFontSheet,
    showProjectsModal,
    showShortcutsDialog,
  ]);

  const handleMoveSegmentTrack = useCallback(
    (segmentId: string, targetTrackId: string) => {
      flushDebouncedBatch();
      history.commit(
        (prev) => {
          const target = prev.segments.find((s) => s.id === segmentId);
          if (!target || getSegmentTrackId(target) === targetTrackId) return prev;
          const nextSegments = moveSegmentOnTimeline(
            prev.segments,
            prev.tracks,
            segmentId,
            targetTrackId,
            target.start,
            video?.duration || 3600
          );
          if (nextSegments === prev.segments) return prev;
          return { ...prev, segments: nextSegments };
        },
        { label: 'Move caption track' }
      );
    },
    [flushDebouncedBatch, history, video?.duration]
  );

  const handleToggleTrackVisibility = useCallback(
    (trackId: string) => {
      flushDebouncedBatch();
      history.commit(
        (prev) => ({
          ...prev,
          tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, visible: !t.visible } : t)),
        }),
        { label: 'Toggle track visibility' }
      );
    },
    [flushDebouncedBatch, history]
  );

  const handleToggleTrackLock = useCallback(
    (trackId: string) => {
      flushDebouncedBatch();
      history.commit(
        (prev) => ({
          ...prev,
          tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
        }),
        { label: 'Toggle track lock' }
      );
    },
    [flushDebouncedBatch, history]
  );

  const handleBeginTimelineDrag = useCallback(
    (label = 'Move caption on timeline') => {
      flushDebouncedBatch();
      history.beginBatch(label, 'timeline:drag');
    },
    [flushDebouncedBatch, history]
  );

  const handleMoveSegmentTransient = useCallback(
    (segmentId: string, targetTrackId: string, desiredStart: number) => {
      history.setTransient((prev) => {
        const nextSegments = moveSegmentOnTimeline(
          prev.segments,
          prev.tracks,
          segmentId,
          targetTrackId,
          desiredStart,
          video?.duration || 3600
        );
        if (nextSegments === prev.segments) return prev;
        return { ...prev, segments: nextSegments };
      });
    },
    [history, video?.duration]
  );

  const handleResizeSegmentTransient = useCallback(
    (segmentId: string, edge: 'left' | 'right', targetTime: number) => {
      history.setTransient((prev) => {
        const nextSegments = resizeSegmentOnTimeline(
          prev.segments,
          prev.tracks,
          segmentId,
          edge,
          targetTime,
          video?.duration || 3600
        );
        if (nextSegments === prev.segments) return prev;
        return { ...prev, segments: nextSegments };
      });
    },
    [history, video?.duration]
  );

  const handleEndTimelineDrag = useCallback(() => {
    history.endBatch();
  }, [history]);

  // Project Save, New, Rename, Backup Export & Import Actions
  const handleManualSave = useCallback(async () => {
    flushDebouncedBatch();
    await persistActiveProject(true);
  }, [flushDebouncedBatch, persistActiveProject]);

  const handleRenameActiveProject = useCallback(
    async (nextName: string) => {
      const cleaned = nextName.trim().slice(0, 80);
      if (!cleaned) return;
      setProjectName(cleaned);
      await persistActiveProject(true, { name: cleaned });
    },
    [persistActiveProject]
  );

  const handleCreateNewProject = useCallback(async () => {
    flushDebouncedBatch();
    if (saveState === 'unsaved' && (activeProjectId || video || segments.length > 0)) {
      await persistActiveProject(false);
    }

    whisperRef.current?.cancel();
    exportAbortRef.current?.abort();
    waveformAbortRef.current?.abort();
    audioEngineRef.current?.dispose();
    audioEngineRef.current = null;
    setLiveAudioLevel(0);
    resumeCursorRef.current = null;

    setVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setWaveform(EMPTY_WAVEFORM);
    setIsPlaying(false);
    setCurrentTime(0);
    setTranscription({ status: 'idle', progress: 0, message: '' });
    setExportProgress({ status: 'idle', progress: 0, message: '' });
    setExportAdjustmentNotice(null);

    const existing = await listProjects('updatedAt');
    setSavedProjects(existing);
    const prefs = loadFontPreferences();
    const fresh = buildDefaultProject({
      existingNames: existing.map((p) => p.name),
      style: prefs.lastTypography
        ? { ...CAPTION_PRESETS[0].style, horizontalOffset: 50, ...prefs.lastTypography }
        : undefined,
    });

    suppressNextDirtyRef.current = true;
    setActiveProjectId(null);
    setActiveProjectIdState(null);
    setProjectName(fresh.name);
    setProjectCreatedAt(fresh.createdAt);
    setExpectedVideoMeta(null);
    setLastExportedAt(undefined);
    setLastSavedAt(null);
    setSaveState('idle');
    setSaveError(null);
    setIsQuotaError(false);
    setReconnectNotice(null);
    setSelectedSegmentId(null);
    setSelectedModel('Xenova/whisper-tiny.en');
    setSelectedLanguage('auto');
    setHistoryFeedback(null);
    history.reset({
      segments: [],
      tracks: fresh.tracks,
      style: fresh.style,
      exportConfig: { ...DEFAULT_EXPORT_CONFIG },
      audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
      showSafeGuides: false,
      playbackRate: 1,
      activeTrackId: 'primary',
    });
    setShowProjectsModal(false);
  }, [
    activeProjectId,
    flushDebouncedBatch,
    history,
    persistActiveProject,
    saveState,
    segments.length,
    video,
  ]);

  const handleExportProjectBackup = useCallback(() => {
    const snapshot = buildCurrentProjectSnapshot();
    downloadProjectBackup(snapshot);
    showTransientSaveConfirmation(`Backup exported (${snapshot.name}.json)`);
  }, [buildCurrentProjectSnapshot, showTransientSaveConfirmation]);

  const handleImportProjectBackup = useCallback(
    async (file: File) => {
      const res = await importProjectBackupFile(file);
      if (!res.ok || !res.project) {
        setSaveState('error');
        setIsQuotaError(Boolean(res.isQuotaError));
        setSaveError(res.error || 'Could not import project backup file.');
        return;
      }
      const updated = await listProjects('updatedAt');
      setSavedProjects(updated);
      applyLoadedProject(res.project, {
        notice:
          res.warnings && res.warnings.length > 0
            ? res.warnings[0]
            : `Imported "${res.project.name}". Select the original video to continue editing.`,
      });
      showTransientSaveConfirmation(`Imported "${res.project.name}"`);
      setShowProjectsModal(false);
    },
    [applyLoadedProject, showTransientSaveConfirmation]
  );

  const handleDownloadRestoredSrt = useCallback(() => {
    if (segments.length === 0) return;
    const baseName = projectName.replace(/[^a-z0-9-_]+/gi, '_').replace(/^_+|_+$/g, '') || 'captions';
    downloadTextFile(exportToSRT(segments), `${baseName}.srt`, 'text/plain;charset=utf-8');
  }, [projectName, segments]);

  const handleOpenProjectFromDashboard = useCallback(
    async (proj: CaptionProject) => {
      if (saveState === 'unsaved' && activeProjectId && activeProjectId !== proj.id) {
        await persistActiveProject(false);
      }
      if (proj.id === activeProjectId && video) {
        setShowProjectsModal(false);
        return;
      }
      const latest = (await getProjectById(proj.id)) ?? proj;
      applyLoadedProject(latest);
      setShowProjectsModal(false);
    },
    [activeProjectId, applyLoadedProject, persistActiveProject, saveState, video]
  );

  const handleProjectsMutated = useCallback(async () => {
    const refreshed = await listProjects('updatedAt');
    setSavedProjects(refreshed);
    if (activeProjectId) {
      const match = refreshed.find((p) => p.id === activeProjectId);
      if (!match) {
        // Active project was deleted inside the dashboard
        setActiveProjectIdState(null);
        setLastSavedAt(null);
        setSaveState('idle');
      } else if (match.name !== projectName) {
        setProjectName(match.name);
      }
    }
  }, [activeProjectId, projectName]);

  // Comprehensive Professional Keyboard Shortcuts Dispatcher (customizable, OS-aware, text-input safe)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;

      // Keep '[' and ']' legacy subtitle transport jump working when not typing/in modals
      if (
        video &&
        !showShortcutsDialog &&
        !showFontSheet &&
        !showProjectsModal &&
        !isEditableTextTarget(target) &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        if (e.key === '[') {
          e.preventDefault();
          jumpAdjacentSubtitle('prev');
          return;
        }
        if (e.key === ']') {
          e.preventDefault();
          jumpAdjacentSubtitle('next');
          return;
        }
      }

      const action = matchShortcutAction(e, shortcutBindings, {
        target,
        hasVideo: Boolean(video),
        timelineHasFocus: timelineHasFocusRef.current,
        isModalOpen: showShortcutsDialog || showFontSheet || showProjectsModal,
        isTouchDevice,
        enableOnTouchDevices: shortcutPrefs.enableOnTouchDevices,
      });

      if (!action) return;

      switch (action) {
        // 1. Playback Shortcuts
        case 'playPause':
          e.preventDefault();
          togglePlay();
          break;
        case 'seekBack1s':
          e.preventDefault();
          seekTo(currentTime - 1);
          break;
        case 'seekForward1s':
          e.preventDefault();
          seekTo(currentTime + 1);
          break;
        case 'seekBack5s':
          e.preventDefault();
          seekTo(currentTime - 5);
          break;
        case 'seekForward5s':
          e.preventDefault();
          seekTo(currentTime + 5);
          break;
        case 'goToStart':
          e.preventDefault();
          seekTo(0);
          break;
        case 'goToEnd':
          if (video) {
            e.preventDefault();
            seekTo(video.duration);
          }
          break;
        case 'prevFrame':
          e.preventDefault();
          stepFrame(-1);
          break;
        case 'nextFrame':
          e.preventDefault();
          stepFrame(1);
          break;

        // 2. Caption Editing Shortcuts
        case 'undo':
          e.preventDefault();
          handleUndo();
          break;
        case 'redo':
          e.preventDefault();
          handleRedo();
          break;
        case 'deleteCaption':
          if (selectedSegmentId || selectedSegmentIds.length > 0) {
            e.preventDefault();
            handleDeleteSelectedSegments();
          }
          break;
        case 'editCaption':
          if (segments.length > 0) {
            e.preventDefault();
            handleEditSelectedCaption();
          }
          break;
        case 'cancelEdit':
          e.preventDefault();
          handleCancelCurrentEditing();
          break;
        case 'duplicateCaption':
          if (selectedSegmentId) {
            e.preventDefault();
            handleDuplicateSegment(selectedSegmentId);
          }
          break;
        case 'selectAllCaptions':
          if (segments.length > 0) {
            e.preventDefault();
            handleSelectAllTimelineCaptions();
          }
          break;
        case 'splitCaption':
          if (selectedSegmentId) {
            e.preventDefault();
            handleSplitSegment(selectedSegmentId);
          }
          break;
        case 'mergeCaption':
          if (selectedSegmentId) {
            e.preventDefault();
            handleMergeWithNext(selectedSegmentId);
          }
          break;

        // 3. Timeline Shortcuts
        case 'zoomIn':
          e.preventDefault();
          timelineRef.current?.zoomIn();
          break;
        case 'zoomOut':
          e.preventDefault();
          timelineRef.current?.zoomOut();
          break;
        case 'selectPrevCaption':
          if (segments.length > 0) {
            e.preventDefault();
            handleSelectAdjacentCaption('prev');
          }
          break;
        case 'selectNextCaption':
          if (segments.length > 0) {
            e.preventDefault();
            handleSelectAdjacentCaption('next');
          }
          break;
        case 'nudgeCaptionEarlier':
          if (selectedSegmentId || segments.length > 0) {
            e.preventDefault();
            handleNudgeSelectedCaption(-0.1);
          }
          break;
        case 'nudgeCaptionLater':
          if (selectedSegmentId || segments.length > 0) {
            e.preventDefault();
            handleNudgeSelectedCaption(0.1);
          }
          break;

        // 4. Workspace Shortcuts
        case 'saveProject':
          e.preventDefault();
          void handleManualSave();
          break;
        case 'openShortcutHelp':
          e.preventDefault();
          openShortcutsHelp('help');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    video,
    shortcutBindings,
    shortcutPrefs.enableOnTouchDevices,
    isTouchDevice,
    showShortcutsDialog,
    showFontSheet,
    showProjectsModal,
    togglePlay,
    stepFrame,
    seekTo,
    currentTime,
    jumpAdjacentSubtitle,
    handleManualSave,
    handleUndo,
    handleRedo,
    segments.length,
    selectedSegmentId,
    selectedSegmentIds.length,
    handleDeleteSelectedSegments,
    handleEditSelectedCaption,
    handleCancelCurrentEditing,
    handleDuplicateSegment,
    handleSelectAllTimelineCaptions,
    handleSplitSegment,
    handleMergeWithNext,
    handleSelectAdjacentCaption,
    handleNudgeSelectedCaption,
    openShortcutsHelp,
  ]);

  // Local Whisper Speech Recognition (Chunked, Streaming, Auto-Language, Pause/Resume & Cancel)
  const runTranscription = async (resume: boolean) => {
    if (!video || isTranscribingRef.current) return;
    isTranscribingRef.current = true;
    if (!whisperRef.current) {
      whisperRef.current = new LocalWhisperEngine();
    }

    const fileSig = `${video.file.name}:${video.file.size}:${video.file.lastModified}`;
    const existingCursor =
      resume &&
      resumeCursorRef.current &&
      resumeCursorRef.current.fileSig === fileSig &&
      resumeCursorRef.current.startChunkIndex > 0
        ? resumeCursorRef.current
        : null;

    if (!existingCursor) {
      resumeCursorRef.current = null;
    }

    try {
      const result = await whisperRef.current.transcribeVideo(
        video.file,
        video.duration,
        selectedModel,
        selectedLanguage,
        (prog) => setTranscription(prog),
        (partial, nextChunkIndex, processedSeconds, meta) => {
          const taggedPartial = partial.map((s) => ({ ...s, trackId: s.trackId || 'primary' }));
          resumeCursorRef.current = {
            startChunkIndex: nextChunkIndex,
            processedSeconds,
            segments: taggedPartial,
            detectedLanguage: meta.detectedLanguage,
            detectedLanguageConfidence: meta.detectedLanguageConfidence,
            fileSig,
          };
          if (taggedPartial.length > 0) {
            history.setTransient((prev) => ({
              ...prev,
              segments: sortSegments([
                ...prev.segments.filter((s) => getSegmentTrackId(s) !== 'primary'),
                ...taggedPartial,
              ]),
            }));
          }
        },
        existingCursor
          ? {
              startChunkIndex: existingCursor.startChunkIndex,
              existingSegments: existingCursor.segments,
              detectedLanguage: existingCursor.detectedLanguage,
              detectedLanguageConfidence: existingCursor.detectedLanguageConfidence,
            }
          : undefined
      );

      resumeCursorRef.current = null;
      if (result.segments.length > 0) {
        const taggedFinal = result.segments.map((s) => ({
          ...s,
          trackId: s.trackId || 'primary',
        }));
        flushDebouncedBatch();
        history.commit(
          (prev) => ({
            ...prev,
            segments: sortSegments([
              ...prev.segments.filter((s) => getSegmentTrackId(s) !== 'primary'),
              ...taggedFinal,
            ]),
          }),
          { label: 'Generate AI captions' }
        );
        setSelectedSegmentId((prev) => prev ?? taggedFinal[0].id);
        setLeftTab('subtitles');
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'TRANSCRIPTION_CANCELLED') {
        const cursor = resumeCursorRef.current;
        if (cursor && cursor.fileSig === fileSig && cursor.startChunkIndex > 0) {
          const pct = Math.min(
            99,
            Math.round((cursor.processedSeconds / Math.max(1, video.duration)) * 100)
          );
          setTranscription({
            status: 'cancelled',
            progress: pct,
            message: `Cancelled at ${formatDuration(cursor.processedSeconds)} with ${cursor.segments.length} caption segments preserved.`,
            canResume: true,
            resumeFromChunk: cursor.startChunkIndex,
            resumeFromSeconds: cursor.processedSeconds,
            detectedLanguage: cursor.detectedLanguage,
            detectedLanguageConfidence: cursor.detectedLanguageConfidence,
            modelLoaded: false,
          });
        } else {
          setTranscription({
            status: 'cancelled',
            progress: 0,
            message: 'Transcription cancelled.',
            canResume: false,
            modelLoaded: false,
          });
        }
        return;
      }
      setTranscription({
        status: 'error',
        progress: 0,
        message: 'Automatic speech recognition could not complete.',
        error:
          err instanceof Error
            ? err.message
            : 'Unable to run local Whisper AI in this browser. You can import an SRT/VTT file or add captions manually.',
        modelLoaded: whisperRef.current?.isModelLoaded() ?? false,
      });
    } finally {
      isTranscribingRef.current = false;
    }
  };

  const handleStartTranscription = () => void runTranscription(false);

  const handlePauseTranscription = () => {
    whisperRef.current?.pause();
    setTranscription((prev) =>
      prev.status === 'transcribing' || prev.status === 'extracting-audio'
        ? {
            ...prev,
            message: 'Pausing cleanly after current audio segment (keeping AI model ready)...',
          }
        : prev
    );
  };

  const handleResumeTranscription = () => {
    if (transcription.status === 'paused' && whisperRef.current?.isModelLoaded()) {
      whisperRef.current.resume();
      return;
    }
    void runTranscription(true);
  };

  const handleCancelTranscription = () => {
    whisperRef.current?.cancel();
    const cursor = resumeCursorRef.current;
    const fileSig = video ? `${video.file.name}:${video.file.size}:${video.file.lastModified}` : '';
    if (video && cursor && cursor.fileSig === fileSig && cursor.startChunkIndex > 0) {
      const pct = Math.min(
        99,
        Math.round((cursor.processedSeconds / Math.max(1, video.duration)) * 100)
      );
      setTranscription({
        status: 'cancelled',
        progress: pct,
        message: `Cancelled at ${formatDuration(cursor.processedSeconds)} with ${cursor.segments.length} caption segments preserved.`,
        canResume: true,
        resumeFromChunk: cursor.startChunkIndex,
        resumeFromSeconds: cursor.processedSeconds,
        detectedLanguage: cursor.detectedLanguage,
        detectedLanguageConfidence: cursor.detectedLanguageConfidence,
        modelLoaded: false,
      });
    } else {
      setTranscription({
        status: 'cancelled',
        progress: 0,
        message: 'Transcription cancelled by user.',
        canResume: false,
        modelLoaded: false,
      });
    }
  };

  const handleReleaseModelMemory = async () => {
    await whisperRef.current?.releaseModelMemory();
    setTranscription((prev) => ({
      ...prev,
      modelLoaded: false,
      message:
        prev.status === 'completed'
          ? 'Transcription ready. Local AI model memory released from browser RAM.'
          : 'Local AI model memory released from browser RAM.',
    }));
  };

  const handleLanguageChangeWithAutoModel = (code: string) => {
    setSelectedLanguage(code);
    // If user picks a non-English language while English-only Tiny is active, automatically switch to Multilingual Tiny
    if (code !== 'en' && code !== 'auto' && selectedModel === 'Xenova/whisper-tiny.en') {
      setSelectedModel('Xenova/whisper-tiny');
    }
  };

  // Real Browser Video Export
  const handleStartExport = async () => {
    if (!video || isExportingRef.current) return;
    isExportingRef.current = true;
    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;

    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }

    try {
      await exportCaptionedVideo(
        video,
        segments,
        style,
        exportConfig,
        controller.signal,
        (prog) => {
          setExportProgress(prog);
          if (prog.status === 'completed') {
            setLastExportedAt(Date.now());
          }
        },
        tracks,
        audioSettings
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'EXPORT_CANCELLED') {
        setExportProgress({
          status: 'cancelled',
          progress: 0,
          message: 'Video export cancelled.',
        });
        return;
      }
      const suggestedAlternative =
        err instanceof ExportEngineError ? err.suggestedAlternative : undefined;
      setExportProgress({
        status: 'error',
        progress: 0,
        stageLabel: 'Export Interrupted',
        message: 'Video rendering could not complete.',
        error:
          err instanceof Error
            ? `${err.message} You can also export clean SRT, VTT, or TXT subtitles below.`
            : 'Browser video encoding failed. Try a lower resolution (720p/480p) or download SRT/VTT subtitles instead.',
        suggestedAlternative,
      });
    } finally {
      isExportingRef.current = false;
    }
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleClearExportOutput = () => {
    setExportProgress({ status: 'idle', progress: 0, message: '' });
  };

  const handleSelectFont = useCallback(
    (family: string) => {
      flushDebouncedBatch();
      recordRecentFont(family);
      history.commit(
        (prev) => ({
          ...prev,
          style: {
            ...prev.style,
            fontFamily: family,
          },
        }),
        { label: `Change font to ${family}` }
      );
      void ensureFontLoaded(family, style.fontWeight, style.italic, 2400).then(() => {
        setFontRevision((v) => v + 1);
      });
    },
    [flushDebouncedBatch, history, style.fontWeight, style.italic]
  );

  const handleCustomFontsChange = useCallback(
    (records: CustomFontRecord[], addedFamily?: string, removedFamily?: string) => {
      setCustomFonts(records);
      if (addedFamily) {
        handleSelectFont(addedFamily);
      } else if (
        removedFamily &&
        style.fontFamily.trim().toLowerCase() === removedFamily.trim().toLowerCase()
      ) {
        handleSelectFont('Plus Jakarta Sans');
      }
      setFontRevision((v) => v + 1);
    },
    [handleSelectFont, style.fontFamily]
  );

  const handleRetryFontAvailability = useCallback(async (family?: string) => {
    if (family) {
      const ok = await ensureFontLoaded(family, 700, false, 3000);
      setFontAvailabilityMap((prev) => ({
        ...prev,
        [family]: ok ? 'loaded' : 'unavailable',
      }));
      setFontRevision((v) => v + 1);
      return;
    }
    setIsProbingFonts(true);
    const map = await probeLibraryFontAvailability();
    setFontAvailabilityMap(map);
    setIsProbingFonts(false);
    setFontRevision((v) => v + 1);
  }, []);

  const isCurrentFontMissing = useMemo(() => {
    void fontRevision;
    if (isProbingFonts || !style.fontFamily.trim()) return false;
    if (
      customFonts.some((f) => f.family.toLowerCase() === style.fontFamily.trim().toLowerCase())
    ) {
      return false;
    }
    if (fontAvailabilityMap[style.fontFamily] === 'loaded') return false;
    return !isFontFamilyLoaded(style.fontFamily);
  }, [fontRevision, isProbingFonts, style.fontFamily, customFonts, fontAvailabilityMap]);

  const previewSampleText = useMemo(() => {
    const activeNow = segments.find((s) => currentTime >= s.start && currentTime <= s.end);
    if (activeNow?.text?.trim()) return activeNow.text.trim();
    const selected = selectedSegmentId
      ? segments.find((s) => s.id === selectedSegmentId)
      : null;
    if (selected?.text?.trim()) return selected.text.trim();
    return segments[0]?.text?.trim() || undefined;
  }, [segments, currentTime, selectedSegmentId]);

  const openRatioSelector = () => {
    setRightTab('ratio');
    if (viewportTier === 'mobile') {
      setMobileSheet('ratio');
    } else if (viewportTier === 'tablet') {
      setTabletInspectorGroup('right');
      setTabletInspectorCollapsed(false);
    } else {
      setRightPanelCollapsed(false);
    }
  };

  const activeRatioMeta = getAspectRatioOption(exportConfig.aspectRatio);
  const activeRatioBadge =
    exportConfig.aspectRatio === 'original'
      ? 'Original'
      : exportConfig.aspectRatio === 'custom'
      ? `Custom (${outputPixelDims.width}×${outputPixelDims.height})`
      : `${activeRatioMeta?.label ?? exportConfig.aspectRatio}`;

  const projectsModalElement = showProjectsModal ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="My Projects Dashboard"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) setShowProjectsModal(false);
      }}
    >
      <div className="w-full sm:max-w-4xl max-h-[92dvh] sm:max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#0D0F16] border border-white/[0.12] shadow-2xl p-3.5 sm:p-6 pb-safe-3 sm:pb-6 cf-sheet-enter sm:animate-none">
        <ProjectsDashboard
          compact
          activeProjectId={activeProjectId}
          onOpenProject={(proj) => void handleOpenProjectFromDashboard(proj)}
          onCreateNewProject={() => void handleCreateNewProject()}
          onProjectsMutated={() => void handleProjectsMutated()}
          onClose={() => setShowProjectsModal(false)}
        />
      </div>
    </div>
  ) : null;

  const isRestoredMissingVideo = Boolean(expectedVideoMeta || segments.length > 0);

  if (!video) {
    return (
      <div className="flex-1 flex flex-col min-h-[calc(100dvh-3rem)] sm:min-h-[calc(100dvh-3.5rem)] lg:min-h-[calc(100dvh-4rem)] bg-[#0B0C10]">
        <ProjectHeaderBar
          projectName={projectName}
          saveState={saveState}
          lastSavedAt={lastSavedAt}
          saveConfirmation={saveConfirmation}
          saveError={saveError}
          isQuotaError={isQuotaError}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          nextUndoLabel={history.nextUndoLabel}
          nextRedoLabel={history.nextRedoLabel}
          historyFeedback={historyFeedback}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onRenameProject={(next) => void handleRenameActiveProject(next)}
          onManualSave={() => void handleManualSave()}
          onNewProject={() => void handleCreateNewProject()}
          onOpenProjectsModal={() => setShowProjectsModal(true)}
          onExportBackup={handleExportProjectBackup}
          onImportBackupFile={(f) => void handleImportProjectBackup(f)}
          onDismissError={() => setSaveError(null)}
          shortcutBindings={shortcutBindings}
          onOpenShortcuts={() => openShortcutsHelp('help')}
        />

        <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
          {reconnectNotice && (
            <div className="mb-4 max-w-2xl w-full flex items-start justify-between gap-3 px-4 py-3 rounded-xl bg-indigo-500/12 border border-indigo-400/25 text-xs text-indigo-100">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-indigo-300 shrink-0 mt-0.5" />
                <span>{reconnectNotice}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setReconnectNotice(null)}
                className="text-indigo-300 hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isRestoredMissingVideo ? (
            <MissingVideoReconnectCard
              projectName={projectName}
              expectedVideo={expectedVideoMeta ?? undefined}
              segments={segments}
              style={style}
              exportConfig={exportConfig}
              lastSavedAt={lastSavedAt}
              onReconnectVideo={handleReconnectVideo}
              onExportBackup={handleExportProjectBackup}
              onDownloadSrt={handleDownloadRestoredSrt}
              onStartNewProject={() => void handleCreateNewProject()}
              onOpenProjectsModal={() => setShowProjectsModal(true)}
            />
          ) : (
            <VideoDropzone
              video={null}
              onVideoLoaded={handleVideoLoaded}
              onRemoveVideo={handleRemoveVideo}
            />
          )}

          {savedProjects.length > 0 && !isRestoredMissingVideo && (
            <div className="mt-6 max-w-2xl w-full rounded-xl bg-[#12141E] border border-white/[0.08] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                  <FolderOpen className="w-3.5 h-3.5 text-indigo-400" />
                  Recent Local Projects ({savedProjects.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowProjectsModal(true)}
                  className="text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors"
                >
                  Open My Projects
                </button>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {savedProjects.slice(0, 4).map((proj) => (
                  <div
                    key={proj.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="text-slate-200 font-medium truncate">{proj.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {proj.segments.length} captions
                        {proj.videoMeta?.duration ? ` · ${formatDuration(proj.videoMeta.duration)}` : ''}
                        {' · '}Saved {formatClockTime(proj.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenProjectFromDashboard(proj)}
                      className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 transition-colors shrink-0"
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {projectsModalElement}
        <KeyboardShortcutsDialog
          open={showShortcutsDialog}
          initialTab={shortcutsDialogTab}
          bindings={shortcutBindings}
          customBindings={shortcutPrefs.customBindings}
          isTouchDevice={isTouchDevice}
          enableOnTouchDevices={shortcutPrefs.enableOnTouchDevices}
          onClose={() => setShowShortcutsDialog(false)}
          onUpdateBinding={handleUpdateShortcutBinding}
          onResetSingleBinding={handleResetSingleShortcut}
          onRestoreAllDefaults={handleRestoreDefaultShortcuts}
          onToggleEnableOnTouch={handleToggleTouchShortcuts}
        />
      </div>
    );
  }

  // Reusable Left Panel (AI, Subtitles, Audio, Export) — mounted only in active layout slot
  const renderLeftInspectorPanel = () => (
    <SubtitleListPanel
      activeTab={leftTab}
      onTabChange={(t) => {
        setLeftTab(t);
        if (viewportTier === 'mobile') {
          if (t === 'export') setMobileSheet('export');
          else if (t === 'audio') setMobileSheet('audio');
          else setMobileSheet('captions');
        }
      }}
      video={video}
      segments={segments}
      tracks={tracks}
      activeTrackId={activeTrackId}
      selectedSegmentId={selectedSegmentId}
      selectedSegmentIds={selectedSegmentIds}
      shortcutBindings={shortcutBindings}
      focusEditRequest={focusEditRequest}
      currentTime={currentTime}
      onSelectSegment={handleSelectSingleSegment}
      onSelectTrack={handleSelectTrack}
      onSeek={seekTo}
      onUpdateSegment={handleUpdateSegment}
      onUpdateWord={handleUpdateWord}
      onSplitSegment={handleSplitSegment}
      onMergeWithNext={handleMergeWithNext}
      onDuplicateSegment={handleDuplicateSegment}
      onMoveSegmentTrack={handleMoveSegmentTrack}
      onAddSegment={handleAddSegment}
      onDeleteSegment={handleDeleteSegment}
      onImportSegments={(imported) => {
        flushDebouncedBatch();
        const tagged = imported.map((s) => ({
          ...s,
          trackId: s.trackId || activeTrackId || 'primary',
        }));
        history.commit(
          (prev) => ({
            ...prev,
            segments: sortSegments([
              ...prev.segments.filter(
                (s) => getSegmentTrackId(s) !== (activeTrackId || 'primary')
              ),
              ...tagged,
            ]),
          }),
          { label: 'Import subtitles' }
        );
        setSelectedSegmentId(tagged[0]?.id ?? null);
      }}
      selectedModel={selectedModel}
      onModelChange={setSelectedModel}
      selectedLanguage={selectedLanguage}
      onLanguageChange={handleLanguageChangeWithAutoModel}
      transcription={transcription}
      onStartTranscription={handleStartTranscription}
      onPauseTranscription={handlePauseTranscription}
      onResumeTranscription={handleResumeTranscription}
      onCancelTranscription={handleCancelTranscription}
      onReleaseModelMemory={() => void handleReleaseModelMemory()}
      audioSettings={audioSettings}
      waveform={waveform}
      isPlaying={isPlaying}
      liveOutputLevel={liveAudioLevel}
      onChangeAudioSettings={handleChangeAudioSettings}
      onResetAudio={handleResetAudio}
      onTogglePlayPreview={togglePlay}
      onPreviewFadeIn={handlePreviewFadeIn}
      onPreviewFadeOut={handlePreviewFadeOut}
      exportConfig={exportConfig}
      onExportConfigChange={handleExportConfigChange}
      exportProgress={exportProgress}
      onStartExport={handleStartExport}
      onCancelExport={handleCancelExport}
      onClearExportOutput={handleClearExportOutput}
      onOpenRatioPanel={openRatioSelector}
      exportAdjustmentNotice={exportAdjustmentNotice}
    />
  );

  // Reusable Right Panel (Presets, Aspect Ratio, Style Customization) — mounted only in active layout slot
  const renderRightInspectorPanel = () => (
    <CaptionStylePanel
      activeTab={rightTab}
      onTabChange={(t) => {
        setRightTab(t);
        if (viewportTier === 'mobile') {
          setMobileSheet(t === 'ratio' ? 'ratio' : 'styles');
        }
      }}
      style={style}
      onChange={handleStyleChange}
      video={video}
      exportConfig={exportConfig}
      onExportConfigChange={handleExportConfigChange}
      showSafeGuides={showSafeGuides}
      onToggleSafeGuides={handleToggleSafeGuides}
      hasCaptions={segments.length > 0}
      hasWordTimestamps={segments.some((seg) => seg.hasWordTimestamps === true)}
      previewSampleText={previewSampleText}
      customFonts={customFonts}
      fontAvailabilityMap={fontAvailabilityMap}
      isProbingFonts={isProbingFonts}
      isCurrentFontMissing={isCurrentFontMissing}
      onSelectFont={handleSelectFont}
      onCustomFontsChange={handleCustomFontsChange}
      onRetryFontAvailability={handleRetryFontAvailability}
      onOpenFontSheet={() => setShowFontSheet(true)}
    />
  );

  // Dynamic desktop grid template supporting collapsible left & right panels across 1024px–2560px+
  const desktopGridClass = (() => {
    if (!leftPanelCollapsed && !rightPanelCollapsed) {
      return 'grid-cols-[276px_minmax(0,1fr)_276px] xl:grid-cols-[312px_minmax(0,1fr)_312px] 2xl:grid-cols-[344px_minmax(0,1fr)_344px]';
    }
    if (leftPanelCollapsed && !rightPanelCollapsed) {
      return 'grid-cols-[minmax(0,1fr)_276px] xl:grid-cols-[minmax(0,1fr)_312px] 2xl:grid-cols-[minmax(0,1fr)_344px]';
    }
    if (!leftPanelCollapsed && rightPanelCollapsed) {
      return 'grid-cols-[276px_minmax(0,1fr)] xl:grid-cols-[312px_minmax(0,1fr)] 2xl:grid-cols-[344px_minmax(0,1fr)]';
    }
    return 'grid-cols-[minmax(0,1fr)]';
  })();

  const mobileSheetTitle =
    mobileSheet === 'captions'
      ? 'Captions & AI Speech'
      : mobileSheet === 'audio'
      ? 'Audio Controls'
      : mobileSheet === 'export'
      ? 'Export Video & Subtitles'
      : mobileSheet === 'ratio'
      ? 'Aspect Ratio & Framing'
      : 'Caption Styles & Design';

  return (
    <div className="flex-1 flex flex-col min-h-[calc(100dvh-3rem)] sm:min-h-[calc(100dvh-3.5rem)] lg:min-h-[calc(100dvh-4rem)] bg-[#0B0C10]">
      {/* Persistent Project Bar: Rename, Auto-save Status, Undo/Redo, Manual Save, New, Backup & My Projects */}
      <ProjectHeaderBar
        projectName={projectName}
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        saveConfirmation={saveConfirmation}
        saveError={saveError}
        isQuotaError={isQuotaError}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        nextUndoLabel={history.nextUndoLabel}
        nextRedoLabel={history.nextRedoLabel}
        historyFeedback={historyFeedback}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onRenameProject={(next) => void handleRenameActiveProject(next)}
        onManualSave={() => void handleManualSave()}
        onNewProject={() => void handleCreateNewProject()}
        onOpenProjectsModal={() => setShowProjectsModal(true)}
        onExportBackup={handleExportProjectBackup}
        onImportBackupFile={(f) => void handleImportProjectBackup(f)}
        onDismissError={() => setSaveError(null)}
        shortcutBindings={shortcutBindings}
        onOpenShortcuts={() => openShortcutsHelp('help')}
      />

      {reconnectNotice && (
        <div className="px-3 sm:px-4 py-2 bg-indigo-500/12 border-b border-indigo-400/25">
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-2 text-xs text-indigo-100">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
              <span className="truncate">{reconnectNotice}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss reconnect notice"
              onClick={() => setReconnectNotice(null)}
              className="p-1 text-indigo-300 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top File Metadata & Quick Actions Bar */}
      <VideoDropzone
        video={video}
        onVideoLoaded={handleVideoLoaded}
        onRemoveVideo={handleRemoveVideo}
        compact
      />

      {/* Responsive Studio Workspace Grid:
          - Mobile (<768px): Live Stage + Timeline + Bottom Tool Dock & Bottom Sheet Drawers
          - Tablet (768–1023px): Dedicated 2-Column Studio (Stage Left + Collapsible Unified Inspector Right)
          - Desktop (>=1024px): Full 3-Panel Studio with Collapsible Left & Right Sidebars (centered max-w-[1920px]) */}
      <div
        className={`flex-1 w-full max-w-[1920px] mx-auto grid min-h-0 ${
          viewportTier === 'desktop'
            ? desktopGridClass
            : viewportTier === 'tablet'
            ? tabletInspectorCollapsed
              ? 'grid-cols-[minmax(0,1fr)]'
              : 'grid-cols-[minmax(0,1fr)_312px]'
            : 'grid-cols-1'
        }`}
      >
        {/* DESKTOP LEFT SIDEBAR (collapsible on >=1024px) */}
        {viewportTier === 'desktop' && !leftPanelCollapsed && (
          <aside className="border-r border-white/[0.08] h-[calc(100dvh-18.5rem)] min-h-[420px] overflow-hidden flex flex-col">
            {renderLeftInspectorPanel()}
          </aside>
        )}

        {/* CENTER VIDEO PREVIEW STAGE (Always Visible Across All 14 Viewports) */}
        <section
          ref={stageRef}
          className="flex flex-col bg-[#090A0E] min-h-0 min-w-0 relative"
        >
          {/* Aspect Ratio, Framing, Panel Collapse Toggles, Safe Area & Fullscreen Toolbar */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 border-b border-white/[0.06] bg-[#0D0F16]">
            <div className="flex items-center gap-1 min-w-0 flex-1">
              {/* Desktop Left Panel Collapse/Expand Button */}
              {viewportTier === 'desktop' && (
                <button
                  type="button"
                  onClick={() => setLeftPanelCollapsed((c) => !c)}
                  title={leftPanelCollapsed ? 'Expand captions & tools sidebar' : 'Collapse left sidebar'}
                  aria-label={leftPanelCollapsed ? 'Expand left sidebar' : 'Collapse left sidebar'}
                  className={`inline-flex items-center justify-center min-w-[30px] min-h-[30px] rounded-md border transition-colors shrink-0 mr-0.5 ${
                    leftPanelCollapsed
                      ? 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {leftPanelCollapsed ? (
                    <PanelLeftOpen className="w-3.5 h-3.5" />
                  ) : (
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {/* Quick Ratio Switcher + All 12 Ratios Button */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
                {QUICK_RATIOS.map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => handleExportConfigChange((prev) => ({ ...prev, aspectRatio: ar }))}
                    className={`min-h-[32px] sm:min-h-[28px] px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      exportConfig.aspectRatio === ar
                        ? 'bg-indigo-500 text-white'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {ar === 'original' ? 'Original' : ar}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={openRatioSelector}
                  className={`inline-flex items-center gap-1 min-h-[32px] sm:min-h-[28px] px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    !QUICK_RATIOS.includes(exportConfig.aspectRatio) || rightTab === 'ratio'
                      ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  <Crop className="w-3 h-3" />
                  {!QUICK_RATIOS.includes(exportConfig.aspectRatio) ? activeRatioBadge : 'All 12'}
                </button>
              </div>
            </div>

            {/* Quick Framing Mode + Safe Area + Fullscreen + Right/Tablet Panel Collapse Toggle */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <div className="hidden xl:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#090A0E] border border-white/[0.07]">
                {(
                  [
                    { id: 'cover', label: 'Fill' },
                    { id: 'contain-blur', label: 'Blur BG' },
                    { id: 'contain-color', label: 'Color BG' },
                  ] as { id: VideoFramingMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleExportConfigChange((prev) => ({ ...prev, fitMode: mode.id }))}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      exportConfig.fitMode === mode.id
                        ? 'bg-white/14 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleToggleSafeGuides}
                title="Toggle caption safe-area guides"
                aria-label="Toggle caption safe-area guides"
                className={`inline-flex items-center justify-center gap-1 min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] px-2 py-1 rounded-md text-xs border transition-colors whitespace-nowrap ${
                  showSafeGuides
                    ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {showSafeGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span className="hidden 2xl:inline">Safe</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen preview' : 'Enter fullscreen preview'}
                className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] px-2 py-1 rounded-md text-xs text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Desktop Right Panel Collapse/Expand Button */}
              {viewportTier === 'desktop' && (
                <button
                  type="button"
                  onClick={() => setRightPanelCollapsed((c) => !c)}
                  title={rightPanelCollapsed ? 'Expand styles & design sidebar' : 'Collapse right sidebar'}
                  aria-label={rightPanelCollapsed ? 'Expand right sidebar' : 'Collapse right sidebar'}
                  className={`inline-flex items-center justify-center min-w-[30px] min-h-[30px] rounded-md border transition-colors shrink-0 ${
                    rightPanelCollapsed
                      ? 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {rightPanelCollapsed ? (
                    <PanelRightOpen className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRightClose className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {/* Tablet Inspector Collapse/Expand Button */}
              {viewportTier === 'tablet' && (
                <button
                  type="button"
                  onClick={() => setTabletInspectorCollapsed((c) => !c)}
                  title={tabletInspectorCollapsed ? 'Show inspector sidebar' : 'Hide inspector sidebar'}
                  aria-label={tabletInspectorCollapsed ? 'Show inspector sidebar' : 'Hide inspector sidebar'}
                  className={`inline-flex items-center justify-center gap-1 min-h-[32px] px-2 rounded-md text-xs border transition-colors shrink-0 ${
                    tabletInspectorCollapsed
                      ? 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:text-white'
                  }`}
                >
                  {tabletInspectorCollapsed ? (
                    <>
                      <PanelRightOpen className="w-3.5 h-3.5" />
                      <span>Inspector</span>
                    </>
                  ) : (
                    <PanelRightClose className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Synchronized Auto-Resizing Video + Framing + Live Caption Canvas Stage */}
          <div
            ref={stageViewportRef}
            className={`flex-1 flex flex-col items-center justify-center p-2.5 sm:p-4 overflow-hidden relative ${
              viewportTier === 'mobile'
                ? 'h-[38dvh] min-h-[190px] max-h-[360px]'
                : viewportTier === 'tablet'
                ? 'min-h-[320px] max-h-[calc(100dvh-24rem)]'
                : 'min-h-[260px] max-h-[calc(100dvh-24.5rem)]'
            }`}
          >
            <div
              ref={frameBoxRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              style={{
                width: `${previewBoxDims.width}px`,
                height: `${previewBoxDims.height}px`,
              }}
              className={`relative bg-black rounded-xl overflow-hidden border border-white/[0.12] shadow-2xl select-none touch-none ${
                isDraggingCaption ? 'cursor-grabbing border-indigo-400/70' : 'cursor-pointer'
              }`}
            >
              {/* Backing video element provides smooth hardware decoding and native audio playback */}
              <video
                ref={videoRef}
                src={video.url}
                playsInline
                onLoadedData={drawCompositeFrame}
                onSeeked={drawCompositeFrame}
                onPlay={() => setIsPlaying(true)}
                onPause={() => {
                  setIsPlaying(false);
                  drawCompositeFrame();
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  drawCompositeFrame();
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                className="absolute inset-0 w-full h-full object-contain opacity-0 pointer-events-none"
              />

              {/* Unified WYSIWYG Canvas matching export framing, blur/color BG, safe area & multi-track captions 1:1 */}
              <canvas
                ref={canvasRef}
                aria-label="Live captioned video preview canvas. Click to play or pause, drag to reposition captions."
                className="block w-full h-full"
              />

              {/* Live Coordinate HUD shown strictly while dragging caption position */}
              {isDraggingCaption && (
                <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md bg-black/80 border border-indigo-400/40 text-[11px] font-mono tabular-nums text-indigo-200 flex items-center gap-1.5 whitespace-nowrap">
                  <Move className="w-3 h-3" />
                  X: {Math.round(style.horizontalOffset ?? 50)}% · Y: {Math.round(style.verticalOffset)}%
                </div>
              )}
            </div>

            {/* Quiet dimension, auto-save & drag hint line below canvas */}
            <div className="mt-1.5 sm:mt-2 flex items-center justify-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-500">
              <span className="font-mono tabular-nums text-slate-400">
                {activeRatioBadge} · {outputPixelDims.width}×{outputPixelDims.height}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {exportConfig.fitMode === 'cover'
                  ? 'Crop to Fill'
                  : exportConfig.fitMode === 'contain-blur'
                  ? 'Fit + Blur BG'
                  : 'Fit + Color Fill'}
              </span>
              {lastSavedAt && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">
                    ·
                  </span>
                  <span className="hidden sm:inline text-emerald-400/80">
                    Saved {formatClockTime(lastSavedAt)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Upgraded Frame-Accurate Playback Transport Controls (Touch-Friendly on Mobile) */}
          <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 border-t border-white/[0.06] bg-[#0E1017] flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 relative">
            <div className="flex items-center gap-0.5 sm:gap-1.5">
              {/* Prev Subtitle */}
              <button
                type="button"
                disabled={segments.length === 0}
                onClick={() => jumpAdjacentSubtitle('prev')}
                title={formatShortcutTooltip(
                  'Previous subtitle',
                  shortcutBindings.selectPrevCaption,
                  activeShortcutPlatform
                )}
                aria-label="Previous subtitle"
                className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              {/* Step -1 Frame */}
              <button
                type="button"
                onClick={() => stepFrame(-1)}
                title={formatShortcutTooltip(
                  'Previous frame',
                  shortcutBindings.prevFrame,
                  activeShortcutPlatform
                )}
                aria-label="Step back one frame"
                className="inline-flex items-center justify-center min-w-[34px] min-h-[36px] sm:min-w-0 sm:min-h-[28px] px-1.5 py-1 rounded-md text-[11px] font-mono text-slate-300 hover:text-white hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">1f</span>
              </button>

              {/* Play / Pause */}
              <button
                type="button"
                onClick={togglePlay}
                title={formatShortcutTooltip(
                  'Play / Pause',
                  shortcutBindings.playPause,
                  activeShortcutPlatform
                )}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="inline-flex items-center justify-center w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-white text-slate-950 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors shrink-0 mx-0.5"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current" />
                ) : (
                  <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current ml-0.5" />
                )}
              </button>

              {/* Step +1 Frame */}
              <button
                type="button"
                onClick={() => stepFrame(1)}
                title={formatShortcutTooltip(
                  'Next frame',
                  shortcutBindings.nextFrame,
                  activeShortcutPlatform
                )}
                aria-label="Step forward one frame"
                className="inline-flex items-center justify-center min-w-[34px] min-h-[36px] sm:min-w-0 sm:min-h-[28px] px-1.5 py-1 rounded-md text-[11px] font-mono text-slate-300 hover:text-white hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors"
              >
                <span className="hidden sm:inline">1f</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              {/* Next Subtitle */}
              <button
                type="button"
                disabled={segments.length === 0}
                onClick={() => jumpAdjacentSubtitle('next')}
                title={formatShortcutTooltip(
                  'Next subtitle',
                  shortcutBindings.selectNextCaption,
                  activeShortcutPlatform
                )}
                aria-label="Next subtitle"
                className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              {/* Click-to-Seek Exact Timestamp Input */}
              <div className="ml-0.5 sm:ml-1 flex items-center gap-1 text-[11px] sm:text-xs font-mono tabular-nums text-slate-300">
                {isEditingJumpTime ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const parsed = parseTimestampInput(jumpTimeInput, video.duration);
                      if (parsed !== null) {
                        seekTo(parsed);
                      }
                      setIsEditingJumpTime(false);
                    }}
                  >
                    <input
                      type="text"
                      autoFocus
                      aria-label="Jump to timestamp"
                      value={jumpTimeInput}
                      onChange={(e) => setJumpTimeInput(e.target.value)}
                      onBlur={() => setIsEditingJumpTime(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setIsEditingJumpTime(false);
                      }}
                      className="w-16 sm:w-20 px-1.5 py-0.5 rounded bg-[#181B26] border border-indigo-400 text-xs font-mono text-white focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setJumpTimeInput(formatShortTime(currentTime));
                      setIsEditingJumpTime(true);
                    }}
                    title="Click to jump to an exact timestamp (e.g. 0:12.5 or 45)"
                    className="min-h-[32px] sm:min-h-0 px-1 sm:px-1.5 py-0.5 rounded hover:bg-white/[0.08] text-indigo-200 transition-colors"
                  >
                    {formatShortTime(currentTime)}
                  </button>
                )}
                <span className="text-slate-500">/ {formatShortTime(video.duration)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={video.hasAudio === false}
                  onClick={toggleMute}
                  title={
                    video.hasAudio === false
                      ? 'No audio track in source video'
                      : !audioSettings.originalAudioEnabled
                      ? 'Original audio disabled (click to re-enable)'
                      : audioSettings.muted || audioSettings.volume === 0
                      ? 'Unmute audio'
                      : 'Mute audio'
                  }
                  aria-label={
                    audioSettings.muted || !audioSettings.originalAudioEnabled || audioSettings.volume === 0
                      ? 'Unmute audio'
                      : 'Mute audio'
                  }
                  className="text-slate-300 hover:text-white disabled:opacity-35 transition-colors"
                >
                  {video.hasAudio === false ||
                  !audioSettings.originalAudioEnabled ||
                  audioSettings.muted ||
                  audioSettings.volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Audio volume (0% to 200%)"
                  disabled={video.hasAudio === false}
                  min={0}
                  max={200}
                  step={5}
                  value={
                    !audioSettings.originalAudioEnabled || audioSettings.muted
                      ? 0
                      : audioSettings.volume
                  }
                  onChange={(e) => handleTransportVolumeChange(Number(e.target.value))}
                  className="w-14 md:w-16 accent-indigo-500 disabled:opacity-35"
                />
                <button
                  type="button"
                  onClick={openAudioPanel}
                  title="Open Audio Controls panel"
                  className={`text-[10px] font-mono tabular-nums px-1 py-0.5 rounded hover:bg-white/[0.08] transition-colors ${
                    !audioSettings.originalAudioEnabled || audioSettings.muted
                      ? 'text-rose-300'
                      : audioSettings.volume > 100
                      ? 'text-amber-300'
                      : 'text-slate-400'
                  }`}
                >
                  {video.hasAudio === false
                    ? 'No Audio'
                    : !audioSettings.originalAudioEnabled
                    ? 'Off'
                    : audioSettings.muted
                    ? '0%'
                    : `${audioSettings.volume}%`}
                </button>
              </div>

              <button
                type="button"
                onClick={cycleSpeed}
                title="Change playback speed (0.25× – 2×)"
                className="min-h-[34px] sm:min-h-[28px] px-2 py-1 rounded-md text-xs font-mono tabular-nums font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] transition-colors"
              >
                {playbackRate}×
              </button>

              {/* Keyboard Shortcuts Help & Customization Dialog Trigger */}
              <button
                type="button"
                onClick={() => openShortcutsHelp('help')}
                title={formatShortcutTooltip(
                  'Keyboard shortcuts & customization',
                  shortcutBindings.openShortcutHelp,
                  activeShortcutPlatform
                )}
                aria-label="Open keyboard shortcuts help and customization"
                className={`hidden sm:inline-flex items-center justify-center min-w-[30px] min-h-[30px] p-1.5 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors ${
                  showShortcutsDialog
                    ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                    : 'border-white/[0.08] bg-white/[0.04] text-slate-400 hover:text-white'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* TABLET UNIFIED INSPECTOR (768px–1023px Dedicated 2-Column Mode) */}
        {viewportTier === 'tablet' && !tabletInspectorCollapsed && (
          <aside className="border-l border-white/[0.08] h-[calc(100dvh-20rem)] min-h-[420px] flex flex-col overflow-hidden bg-[#10121A]">
            <div className="p-2 border-b border-white/[0.08] bg-[#131622] grid grid-cols-2 gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTabletInspectorGroup('left')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  tabletInspectorGroup === 'left'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
              >
                <Subtitles className="w-3.5 h-3.5" />
                Captions &amp; Export
              </button>
              <button
                type="button"
                onClick={() => setTabletInspectorGroup('right')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  tabletInspectorGroup === 'right'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Style &amp; Ratio
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {tabletInspectorGroup === 'left'
                ? renderLeftInspectorPanel()
                : renderRightInspectorPanel()}
            </div>
          </aside>
        )}

        {/* DESKTOP RIGHT SIDEBAR (collapsible on >=1024px) */}
        {viewportTier === 'desktop' && !rightPanelCollapsed && (
          <aside className="border-l border-white/[0.08] h-[calc(100dvh-18.5rem)] min-h-[420px] overflow-hidden flex flex-col">
            {renderRightInspectorPanel()}
          </aside>
        )}
      </div>

      {/* Bottom Interactive Multi-Track Subtitle & Audio Waveform Timeline */}
      <div className="w-full max-w-[1920px] mx-auto">
        <TimelineBar
          ref={timelineRef}
          duration={video.duration}
          currentTime={currentTime}
          isPlaying={isPlaying}
          segments={segments}
          tracks={tracks}
          captionStyle={style}
          activeTrackId={activeTrackId}
          selectedSegmentId={selectedSegmentId}
          selectedSegmentIds={selectedSegmentIds}
          shortcutBindings={shortcutBindings}
          onTimelineFocusChange={(focused) => {
            timelineHasFocusRef.current = focused;
          }}
          onClearMultiSelection={() =>
            setSelectedSegmentIds(selectedSegmentId ? [selectedSegmentId] : [])
          }
          onDeleteSelectedSegments={handleDeleteSelectedSegments}
          waveform={waveform}
          audioSettings={audioSettings}
          sourceHasAudio={video.hasAudio}
          onToggleMuteAudio={toggleMute}
          onOpenAudioPanel={openAudioPanel}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          nextUndoLabel={history.nextUndoLabel}
          nextRedoLabel={history.nextRedoLabel}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSeek={seekTo}
          onSelectSegment={(id) => {
            handleSelectSingleSegment(id);
            if (id) {
              const seg = segments.find((s) => s.id === id);
              if (seg) {
                history.setTransient((prev) => ({ ...prev, activeTrackId: getSegmentTrackId(seg) }));
              }
              setLeftTab('subtitles');
            }
          }}
          onSelectTrack={handleSelectTrack}
          onToggleTrackVisibility={handleToggleTrackVisibility}
          onToggleTrackLock={handleToggleTrackLock}
          onAddSegment={handleAddSegment}
          onSplitSegment={(id) => handleSplitSegment(id)}
          onMergeSegment={handleMergeWithNext}
          onDuplicateSegment={handleDuplicateSegment}
          onDeleteSegment={handleDeleteSegment}
          onEditSegmentText={handleInlineEditSegmentText}
          onBeginTimelineDrag={handleBeginTimelineDrag}
          onMoveSegmentTransient={handleMoveSegmentTransient}
          onResizeSegmentTransient={handleResizeSegmentTransient}
          onEndTimelineDrag={handleEndTimelineDrag}
        />
      </div>

      {/* MOBILE STICKY BOTTOM TOOL DOCK (<768px — Thumb-Friendly 48px Targets + Safe Area) */}
      {viewportTier === 'mobile' && (
        <nav
          aria-label="Mobile editor tools"
          className="sticky bottom-0 z-30 bg-[#11131C]/95 backdrop-blur-md border-t border-white/[0.1] pb-safe px-safe"
        >
          <div className="grid grid-cols-6 gap-0.5 px-1.5 py-1.5">
            {(
              [
                {
                  id: 'captions',
                  label: 'Text',
                  icon: Subtitles,
                  active: mobileSheet === 'captions',
                  onClick: () => {
                    if (leftTab === 'export' || leftTab === 'audio') setLeftTab('subtitles');
                    setMobileSheet((prev) => (prev === 'captions' ? null : 'captions'));
                  },
                },
                {
                  id: 'styles',
                  label: 'Style',
                  icon: SlidersHorizontal,
                  active: mobileSheet === 'styles',
                  onClick: () => {
                    if (rightTab === 'ratio') setRightTab('presets');
                    setMobileSheet((prev) => (prev === 'styles' ? null : 'styles'));
                  },
                },
                {
                  id: 'fonts',
                  label: 'Fonts',
                  icon: Type,
                  active: showFontSheet,
                  onClick: () => {
                    setMobileSheet(null);
                    setShowFontSheet(true);
                  },
                },
                {
                  id: 'ratio',
                  label: 'Ratio',
                  icon: Crop,
                  active: mobileSheet === 'ratio',
                  onClick: () => {
                    setRightTab('ratio');
                    setMobileSheet((prev) => (prev === 'ratio' ? null : 'ratio'));
                  },
                },
                {
                  id: 'audio',
                  label: 'Audio',
                  icon:
                    video.hasAudio === false ||
                    !audioSettings.originalAudioEnabled ||
                    audioSettings.muted ||
                    audioSettings.volume === 0
                      ? VolumeX
                      : Volume2,
                  active: mobileSheet === 'audio',
                  onClick: () => {
                    setLeftTab('audio');
                    setMobileSheet((prev) => (prev === 'audio' ? null : 'audio'));
                  },
                },
                {
                  id: 'export',
                  label: 'Export',
                  icon: Download,
                  active: mobileSheet === 'export',
                  onClick: () => {
                    setLeftTab('export');
                    setMobileSheet((prev) => (prev === 'export' ? null : 'export'));
                  },
                },
              ] as const
            ).map(({ id, label, icon: Icon, active, onClick }) => (
              <button
                key={id}
                type="button"
                onClick={onClick}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 rounded-xl text-[10px] font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-300 hover:text-white active:bg-white/[0.08]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* MOBILE BOTTOM SHEET DRAWER (<768px — Keeps Video Preview Visible Above in Compact Mode) */}
      {viewportTier === 'mobile' && mobileSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mobileSheetTitle}
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/45"
          onClick={() => setMobileSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full bg-[#11131B] border-t border-white/[0.14] rounded-t-2xl shadow-2xl flex flex-col overflow-hidden pb-safe cf-sheet-enter transition-[height] duration-200 ${
              mobileSheetExpanded ? 'h-[80dvh]' : 'h-[56dvh]'
            }`}
          >
            {/* Sheet Grab Handle & Header */}
            <div className="px-3.5 pt-2 pb-2 border-b border-white/[0.08] bg-[#141722] shrink-0">
              <div className="flex justify-center mb-1.5">
                <span className="w-10 h-1 rounded-full bg-white/20" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white truncate">
                  {mobileSheetTitle}
                </h2>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileSheetExpanded((e) => !e)}
                    aria-label={mobileSheetExpanded ? 'Shrink drawer to see video' : 'Expand drawer taller'}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-slate-200"
                  >
                    {mobileSheetExpanded ? (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        Compact
                      </>
                    ) : (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        Expand
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSheet(null)}
                    aria-label="Close panel"
                    className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Tool Panel Body */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {mobileSheet === 'captions' || mobileSheet === 'audio' || mobileSheet === 'export'
                ? renderLeftInspectorPanel()
                : renderRightInspectorPanel()}
            </div>
          </div>
        </div>
      )}

      {/* Responsive Mobile Bottom Sheet & Desktop Side Panel for Font Library & Custom Uploads */}
      <FontLibrarySheet
        open={showFontSheet}
        onClose={() => setShowFontSheet(false)}
        selectedFontFamily={style.fontFamily}
        captionStyle={style}
        previewSampleText={previewSampleText}
        customFonts={customFonts}
        availabilityMap={fontAvailabilityMap}
        isProbingFonts={isProbingFonts}
        isCurrentFontMissing={isCurrentFontMissing}
        onSelectFont={handleSelectFont}
        onCustomFontsChange={handleCustomFontsChange}
        onRetryFontAvailability={handleRetryFontAvailability}
      />

      {projectsModalElement}

      <KeyboardShortcutsDialog
        open={showShortcutsDialog}
        initialTab={shortcutsDialogTab}
        bindings={shortcutBindings}
        customBindings={shortcutPrefs.customBindings}
        isTouchDevice={isTouchDevice}
        enableOnTouchDevices={shortcutPrefs.enableOnTouchDevices}
        onClose={() => setShowShortcutsDialog(false)}
        onUpdateBinding={handleUpdateShortcutBinding}
        onResetSingleBinding={handleResetSingleShortcut}
        onRestoreAllDefaults={handleRestoreDefaultShortcuts}
        onToggleEnableOnTouch={handleToggleTouchShortcuts}
      />
    </div>
  );
};
