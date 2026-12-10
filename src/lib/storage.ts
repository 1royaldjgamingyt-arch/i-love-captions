import { CAPTION_PRESETS } from '../data/presets';
import {
  AudioSettings,
  CaptionProject,
  CaptionSegment,
  CaptionStyle,
  ExportConfig,
  ProjectBackupEnvelope,
  ProjectEditorSettings,
  ProjectStatus,
  ProjectTranscriptionData,
  ProjectVideoMetadata,
  StorageQuotaInfo,
  SubtitleTrack,
  WhisperModelId,
} from '../types/caption';
import { DEFAULT_AUDIO_SETTINGS, sanitizeAudioSettings } from './audioProcessor';
import { DEFAULT_SUBTITLE_TRACKS, ensureTracks } from './timelineEngine';

const DB_NAME = 'captionflow-local-v1';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const DRAFT_KEY = 'current-draft';
const ACTIVE_PROJECT_KEY = 'captionflow_active_project_id_v1';

export const PROJECT_SCHEMA_VERSION = 2;
export const MAX_BACKUP_FILE_BYTES = 20 * 1024 * 1024; // 20 MB JSON backup cap (no video binary)
const MAX_IMPORTED_SEGMENTS = 25_000;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const RASTER_THUMBNAIL_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i;

function stripDangerousKeys<T>(input: T, depth = 0): T {
  if (depth > 14 || input === null || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(input as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys((input as Record<string, unknown>)[key], depth + 1);
  }
  return Object.assign({}, clean) as T;
}

function clampFinite(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeColorString(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (trimmed === 'transparent') return trimmed;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function sanitizeCaptionStyle(raw: unknown): CaptionStyle {
  const base: CaptionStyle = {
    ...CAPTION_PRESETS[0].style,
    horizontalOffset: 50,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const s = raw as Record<string, unknown>;
  const validAnims = new Set([
    'none',
    'fade',
    'fade-in',
    'fade-out',
    'pop',
    'pop-in',
    'bounce',
    'slide-up',
    'slide-down',
    'zoom-in',
    'typewriter',
    'word-by-word',
    'karaoke',
    'highlight-box',
    'glitch',
    'shake',
  ]);
  const validColorEffects = new Set([
    'solid',
    'gradient',
    'animated-gradient',
    'dual-color',
    'rainbow',
    'fire',
    'rgb-split',
  ]);
  const validPositions = new Set(['top', 'middle', 'bottom']);
  const validAlignments = new Set(['left', 'center', 'right']);
  const validTransforms = new Set(['none', 'uppercase', 'lowercase']);

  const fontFamily =
    typeof s.fontFamily === 'string' && s.fontFamily.trim().length > 0 && s.fontFamily.trim().length <= 120
      ? s.fontFamily.trim().replace(/[;"<>\\]/g, '')
      : base.fontFamily;

  return {
    presetId:
      typeof s.presetId === 'string' && s.presetId.trim().length > 0 && s.presetId.length <= 80
        ? s.presetId.trim()
        : base.presetId,
    fontFamily: fontFamily || base.fontFamily,
    fontSize: clampFinite(s.fontSize, base.fontSize, 12, 160),
    fontWeight: clampFinite(s.fontWeight, base.fontWeight, 100, 900),
    italic: typeof s.italic === 'boolean' ? s.italic : base.italic,
    uppercase: typeof s.uppercase === 'boolean' ? s.uppercase : base.uppercase,
    textTransform:
      typeof s.textTransform === 'string' && validTransforms.has(s.textTransform)
        ? (s.textTransform as CaptionStyle['textTransform'])
        : base.textTransform,
    letterSpacing: clampFinite(s.letterSpacing, base.letterSpacing, -6, 30),
    wordSpacing: clampFinite(s.wordSpacing, base.wordSpacing ?? 0, -10, 40),
    lineHeight: clampFinite(s.lineHeight, base.lineHeight, 0.8, 3),
    textColor: safeColorString(s.textColor, base.textColor),
    highlightColor: safeColorString(s.highlightColor, base.highlightColor),
    highlightBgColor: safeColorString(s.highlightBgColor, base.highlightBgColor),
    secondaryColor: s.secondaryColor ? safeColorString(s.secondaryColor, base.textColor) : base.secondaryColor,
    gradientEnabled: typeof s.gradientEnabled === 'boolean' ? s.gradientEnabled : base.gradientEnabled,
    gradientFrom: safeColorString(s.gradientFrom, base.gradientFrom),
    gradientTo: safeColorString(s.gradientTo, base.gradientTo),
    colorEffect:
      typeof s.colorEffect === 'string' && validColorEffects.has(s.colorEffect)
        ? (s.colorEffect as CaptionStyle['colorEffect'])
        : base.colorEffect,
    outlineColor: safeColorString(s.outlineColor, base.outlineColor),
    outlineWidth: clampFinite(s.outlineWidth, base.outlineWidth, 0, 24),
    outlineOnly: typeof s.outlineOnly === 'boolean' ? s.outlineOnly : base.outlineOnly,
    shadowColor: safeColorString(s.shadowColor, base.shadowColor),
    shadowBlur: clampFinite(s.shadowBlur, base.shadowBlur, 0, 64),
    shadowOffsetX: clampFinite(s.shadowOffsetX, base.shadowOffsetX ?? 0, -32, 32),
    shadowOffsetY: clampFinite(s.shadowOffsetY, base.shadowOffsetY, -32, 32),
    shadow3dDepth: clampFinite(s.shadow3dDepth, base.shadow3dDepth ?? 0, 0, 12),
    glowColor:
      s.glowColor !== undefined
        ? safeColorString(s.glowColor, base.glowColor ?? '#FFFFFF')
        : base.glowColor,
    glowIntensity: clampFinite(s.glowIntensity, base.glowIntensity, 0, 64),
    backgroundColor: safeColorString(s.backgroundColor, base.backgroundColor),
    backgroundOpacity: clampFinite(s.backgroundOpacity, base.backgroundOpacity, 0, 1),
    backgroundPaddingX: clampFinite(s.backgroundPaddingX, base.backgroundPaddingX, 0, 80),
    backgroundPaddingY: clampFinite(s.backgroundPaddingY, base.backgroundPaddingY, 0, 60),
    backgroundRadius: clampFinite(s.backgroundRadius, base.backgroundRadius, 0, 60),
    borderColor: s.borderColor ? safeColorString(s.borderColor, '#FFFFFF') : base.borderColor,
    borderWidth: clampFinite(s.borderWidth, base.borderWidth ?? 0, 0, 12),
    glassBackdrop: typeof s.glassBackdrop === 'boolean' ? s.glassBackdrop : base.glassBackdrop,
    position:
      typeof s.position === 'string' && validPositions.has(s.position)
        ? (s.position as CaptionStyle['position'])
        : base.position,
    verticalOffset: clampFinite(s.verticalOffset, base.verticalOffset, 5, 95),
    horizontalOffset: clampFinite(s.horizontalOffset, 50, 5, 95),
    alignment:
      typeof s.alignment === 'string' && validAlignments.has(s.alignment)
        ? (s.alignment as CaptionStyle['alignment'])
        : base.alignment,
    maxWordsPerLine: Math.round(clampFinite(s.maxWordsPerLine, base.maxWordsPerLine, 1, 14)),
    animationMode:
      typeof s.animationMode === 'string' && validAnims.has(s.animationMode)
        ? (s.animationMode as CaptionStyle['animationMode'])
        : base.animationMode,
    animationSpeed: clampFinite(s.animationSpeed, base.animationSpeed ?? 1, 0.25, 3),
  };
}

function sanitizeExportConfig(raw: unknown): ExportConfig {
  const base = DEFAULT_PROJECT_EXPORT_CONFIG;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...base };
  }
  const c = raw as Record<string, unknown>;
  const validRes = new Set(['480p', '720p', '1080p', '1440p', '2160p', 'original']);
  const validRatios = new Set([
    'original',
    '9:16',
    '16:9',
    '1:1',
    '4:5',
    '5:4',
    '4:3',
    '3:4',
    '3:2',
    '2:3',
    '21:9',
    '9:21',
    'custom',
  ]);
  const validFps = new Set<number | 'original'>(['original', 24, 25, 30, 50, 60]);
  const validQuality = new Set(['high', 'balanced', 'compact']);
  const validFit = new Set(['cover', 'contain-blur', 'contain-color']);
  const validFormat = new Set(['mp4', 'webm']);

  const rawFps = c.fps === 'original' ? 'original' : Number(c.fps);
  const fps = validFps.has(rawFps) ? (rawFps as ExportConfig['fps']) : base.fps;

  return {
    resolution:
      typeof c.resolution === 'string' && validRes.has(c.resolution)
        ? (c.resolution as ExportConfig['resolution'])
        : base.resolution,
    aspectRatio:
      typeof c.aspectRatio === 'string' && validRatios.has(c.aspectRatio)
        ? (c.aspectRatio as ExportConfig['aspectRatio'])
        : base.aspectRatio,
    customWidth: Math.round(clampFinite(c.customWidth, base.customWidth, 240, 3840) / 2) * 2,
    customHeight: Math.round(clampFinite(c.customHeight, base.customHeight, 240, 3840) / 2) * 2,
    fitMode:
      typeof c.fitMode === 'string' && validFit.has(c.fitMode)
        ? (c.fitMode as ExportConfig['fitMode'])
        : base.fitMode,
    backgroundColor: safeColorString(c.backgroundColor, base.backgroundColor),
    blurIntensity: Math.round(clampFinite(c.blurIntensity, base.blurIntensity, 0, 60)),
    fps,
    quality:
      typeof c.quality === 'string' && validQuality.has(c.quality)
        ? (c.quality as ExportConfig['quality'])
        : base.quality,
    format:
      typeof c.format === 'string' && validFormat.has(c.format)
        ? (c.format as ExportConfig['format'])
        : base.format,
    includeCaptions: typeof c.includeCaptions === 'boolean' ? c.includeCaptions : base.includeCaptions,
  };
}

export type ProjectSortMode = 'updatedAt' | 'createdAt' | 'name';

export interface SaveProjectResult {
  ok: boolean;
  project?: CaptionProject;
  isQuotaError?: boolean;
  error?: string;
}

export interface BackupParseResult {
  valid: boolean;
  project?: CaptionProject;
  warnings?: string[];
  error?: string;
}

/** Legacy draft interface retained for seamless migration of pre-existing drafts */
export interface StoredDraft {
  id: string;
  name?: string;
  updatedAt: number;
  createdAt?: number;
  schemaVersion?: number;
  status?: ProjectStatus;
  videoName?: string;
  videoDuration?: number;
  videoMeta?: ProjectVideoMetadata;
  transcription?: Partial<ProjectTranscriptionData>;
  segments: CaptionSegment[];
  tracks?: SubtitleTrack[];
  style: CaptionStyle;
  exportConfig?: ExportConfig;
  audioSettings?: Partial<AudioSettings>;
  editorSettings?: Partial<ProjectEditorSettings>;
  lastExportedAt?: number;
}

export const DEFAULT_PROJECT_EXPORT_CONFIG: ExportConfig = {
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

export const DEFAULT_PROJECT_EDITOR_SETTINGS: ProjectEditorSettings = {
  showSafeGuides: false,
  playbackRate: 1,
  activeTrackId: 'primary',
  lastPlayheadTime: 0,
};

export function createProjectId(): string {
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildTranscriptionText(segments: CaptionSegment[]): string {
  return segments
    .map((s) => (s.text || '').trim())
    .filter(Boolean)
    .join('\n');
}

export function computeProjectStatus(params: {
  segments: CaptionSegment[];
  style: CaptionStyle;
  lastExportedAt?: number;
}): ProjectStatus {
  if (params.lastExportedAt && params.lastExportedAt > 0) return 'exported';
  if (params.segments.length === 0) return 'draft';
  const defaultStyle = CAPTION_PRESETS[0].style;
  const isCustomized =
    params.style.presetId !== defaultStyle.presetId ||
    params.style.fontFamily !== defaultStyle.fontFamily ||
    params.style.fontSize !== defaultStyle.fontSize ||
    params.style.textColor !== defaultStyle.textColor ||
    params.style.animationMode !== defaultStyle.animationMode;
  return isCustomized ? 'styled' : 'transcribed';
}

export function formatStorageBytes(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException) {
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }
  if (err instanceof Error) {
    return /quota|storage full|disk full/i.test(err.message);
  }
  return false;
}

function sanitizeSegment(raw: unknown, idx: number): CaptionSegment | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const text = typeof obj.text === 'string' ? obj.text : '';
  const start = typeof obj.start === 'number' && Number.isFinite(obj.start) ? Math.max(0, obj.start) : 0;
  const rawEnd = typeof obj.end === 'number' && Number.isFinite(obj.end) ? obj.end : start + 1;
  const end = Math.max(start + 0.05, rawEnd);
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : `seg_${idx}_${Math.random().toString(36).slice(2, 6)}`;

  const rawWords = Array.isArray(obj.words) ? obj.words : [];
  const words = rawWords
    .map((w, wIdx) => {
      if (!w || typeof w !== 'object') return null;
      const wo = w as Record<string, unknown>;
      const wt = typeof wo.text === 'string' ? wo.text : '';
      if (!wt.trim()) return null;
      const ws =
        typeof wo.start === 'number' && Number.isFinite(wo.start) ? Math.max(0, wo.start) : start;
      const we =
        typeof wo.end === 'number' && Number.isFinite(wo.end) ? Math.max(ws + 0.02, wo.end) : end;
      return {
        id:
          typeof wo.id === 'string' && wo.id.trim() ? wo.id.trim() : `${id}_w_${wIdx}`,
        text: wt,
        start: ws,
        end: we,
        ...(typeof wo.customColor === 'string' ? { customColor: wo.customColor } : {}),
        ...(typeof wo.emphasized === 'boolean' ? { emphasized: wo.emphasized } : {}),
      };
    })
    .filter((w): w is NonNullable<typeof w> => w !== null);

  return {
    id,
    trackId: typeof obj.trackId === 'string' && obj.trackId.trim() ? obj.trackId : 'primary',
    start,
    end,
    text,
    words:
      words.length > 0
        ? words
        : text
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((t, wIdx) => ({
              id: `${id}_w_${wIdx}`,
              text: t,
              start,
              end,
            })),
    hasWordTimestamps: obj.hasWordTimestamps === true,
  };
}

/**
 * Normalizes any stored record (including legacy StoredDraft records) into a complete CaptionProject.
 */
export function normalizeToCaptionProject(raw: StoredDraft | CaptionProject): CaptionProject {
  const now = Date.now();
  const baseStyle = sanitizeCaptionStyle(raw.style);

  const segments = Array.isArray(raw.segments)
    ? raw.segments
        .slice(0, MAX_IMPORTED_SEGMENTS)
        .map((s, idx) => sanitizeSegment(s, idx))
        .filter((s): s is CaptionSegment => s !== null)
    : [];

  const tracks = ensureTracks(raw.tracks);
  const exportConfig = sanitizeExportConfig(raw.exportConfig);

  const legacyDraft = raw as StoredDraft;
  let videoMeta: ProjectVideoMetadata | undefined = raw.videoMeta
    ? {
        name: String(raw.videoMeta.name || 'Original Video').slice(0, 260),
        sizeBytes: Math.max(0, Number(raw.videoMeta.sizeBytes) || 0),
        duration: Math.max(0, Number(raw.videoMeta.duration) || 0),
        width: clampFinite(raw.videoMeta.width, 1920, 16, 15360),
        height: clampFinite(raw.videoMeta.height, 1080, 16, 15360),
        mimeType: String(raw.videoMeta.mimeType || 'video/mp4').slice(0, 80),
        ...(typeof raw.videoMeta.thumbnailDataUrl === 'string' &&
        RASTER_THUMBNAIL_DATA_URL_RE.test(raw.videoMeta.thumbnailDataUrl) &&
        raw.videoMeta.thumbnailDataUrl.length < 400_000
          ? { thumbnailDataUrl: raw.videoMeta.thumbnailDataUrl }
          : {}),
        ...(typeof raw.videoMeta.detectedFps === 'number' && Number.isFinite(raw.videoMeta.detectedFps)
          ? { detectedFps: clampFinite(raw.videoMeta.detectedFps, 30, 1, 240) }
          : {}),
        ...(typeof raw.videoMeta.hasAudio === 'boolean'
          ? { hasAudio: raw.videoMeta.hasAudio }
          : {}),
      }
    : undefined;

  if (!videoMeta && legacyDraft.videoName) {
    videoMeta = {
      name: legacyDraft.videoName,
      sizeBytes: 0,
      duration: Number(legacyDraft.videoDuration) || 0,
      width: 1920,
      height: 1080,
      mimeType: 'video/mp4',
    };
  }

  const validModels: WhisperModelId[] = [
    'Xenova/whisper-tiny.en',
    'Xenova/whisper-tiny',
    'Xenova/whisper-base',
  ];
  const rawModel = raw.transcription?.selectedModel;
  const selectedModel: WhisperModelId =
    rawModel && validModels.includes(rawModel) ? rawModel : 'Xenova/whisper-tiny.en';

  const transcription: ProjectTranscriptionData = {
    fullText:
      typeof raw.transcription?.fullText === 'string' && raw.transcription.fullText.trim()
        ? raw.transcription.fullText
        : buildTranscriptionText(segments),
    selectedModel,
    selectedLanguage:
      typeof raw.transcription?.selectedLanguage === 'string' && raw.transcription.selectedLanguage
        ? raw.transcription.selectedLanguage
        : 'auto',
    ...(typeof raw.transcription?.detectedLanguage === 'string'
      ? { detectedLanguage: raw.transcription.detectedLanguage }
      : {}),
    hasWordTimestamps:
      typeof raw.transcription?.hasWordTimestamps === 'boolean'
        ? raw.transcription.hasWordTimestamps
        : segments.some((s) => s.hasWordTimestamps === true),
  };

  const editorSettings: ProjectEditorSettings = {
    showSafeGuides: Boolean(raw.editorSettings?.showSafeGuides),
    playbackRate:
      typeof raw.editorSettings?.playbackRate === 'number' &&
      raw.editorSettings.playbackRate >= 0.25 &&
      raw.editorSettings.playbackRate <= 2
        ? raw.editorSettings.playbackRate
        : 1,
    activeTrackId:
      typeof raw.editorSettings?.activeTrackId === 'string' &&
      tracks.some((t) => t.id === raw.editorSettings?.activeTrackId)
        ? raw.editorSettings.activeTrackId
        : 'primary',
    lastPlayheadTime:
      typeof raw.editorSettings?.lastPlayheadTime === 'number' &&
      Number.isFinite(raw.editorSettings.lastPlayheadTime)
        ? Math.max(0, raw.editorSettings.lastPlayheadTime)
        : 0,
  };

  const lastExportedAt =
    typeof raw.lastExportedAt === 'number' && raw.lastExportedAt > 0
      ? raw.lastExportedAt
      : undefined;

  const status: ProjectStatus =
    raw.status && ['draft', 'transcribed', 'styled', 'exported'].includes(raw.status)
      ? raw.status
      : computeProjectStatus({ segments, style: baseStyle, lastExportedAt });

  const defaultName =
    raw.name?.trim() ||
    (videoMeta?.name ? videoMeta.name.replace(/\.[^/.]+$/, '') : 'Untitled Project');

  const audioSettings = sanitizeAudioSettings(raw.audioSettings);

  return {
    id: raw.id || createProjectId(),
    schemaVersion: PROJECT_SCHEMA_VERSION,
    name: defaultName,
    createdAt: typeof raw.createdAt === 'number' && raw.createdAt > 0 ? raw.createdAt : raw.updatedAt || now,
    updatedAt: typeof raw.updatedAt === 'number' && raw.updatedAt > 0 ? raw.updatedAt : now,
    status,
    ...(videoMeta ? { videoMeta } : {}),
    transcription,
    segments,
    tracks,
    style: baseStyle,
    exportConfig,
    audioSettings,
    editorSettings,
    ...(lastExportedAt ? { lastExportedAt } : {}),
  };
}

/**
 * Creates a fresh default project object with a unique name (e.g. "Untitled Project 1").
 */
export function buildDefaultProject(options?: {
  name?: string;
  existingNames?: string[];
  style?: CaptionStyle;
  exportConfig?: ExportConfig;
  videoMeta?: ProjectVideoMetadata;
}): CaptionProject {
  const now = Date.now();
  const taken = new Set((options?.existingNames ?? []).map((n) => n.trim().toLowerCase()));

  let name = options?.name?.trim() || '';
  if (!name && options?.videoMeta?.name) {
    name = options.videoMeta.name.replace(/\.[^/.]+$/, '').trim();
  }
  if (!name) {
    let idx = 1;
    while (taken.has(`untitled project ${idx}`)) {
      idx++;
    }
    name = `Untitled Project ${idx}`;
  } else if (taken.has(name.toLowerCase())) {
    let suffix = 2;
    while (taken.has(`${name} (${suffix})`.toLowerCase())) {
      suffix++;
    }
    name = `${name} (${suffix})`;
  }

  return {
    id: createProjectId(),
    schemaVersion: PROJECT_SCHEMA_VERSION,
    name,
    createdAt: now,
    updatedAt: now,
    status: 'draft',
    ...(options?.videoMeta ? { videoMeta: options.videoMeta } : {}),
    transcription: {
      fullText: '',
      selectedModel: 'Xenova/whisper-tiny.en',
      selectedLanguage: 'auto',
      hasWordTimestamps: false,
    },
    segments: [],
    tracks: DEFAULT_SUBTITLE_TRACKS.map((t) => ({ ...t })),
    style: options?.style
      ? { ...options.style, horizontalOffset: options.style.horizontalOffset ?? 50 }
      : { ...CAPTION_PRESETS[0].style, horizontalOffset: 50 },
    exportConfig: options?.exportConfig
      ? { ...DEFAULT_PROJECT_EXPORT_CONFIG, ...options.exportConfig }
      : { ...DEFAULT_PROJECT_EXPORT_CONFIG },
    audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
    editorSettings: { ...DEFAULT_PROJECT_EDITOR_SETTINGS },
  };
}

// ---------------------------------------------------------------------------
// IndexedDB Access Layer (100% local, zero server requests)
// ---------------------------------------------------------------------------

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export function getActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_PROJECT_KEY);
    }
  } catch {
    // Non-fatal in strict private browsing
  }
}

/**
 * Saves or updates a full CaptionProject in local IndexedDB with explicit quota-error reporting.
 */
export async function saveProject(project: CaptionProject): Promise<SaveProjectResult> {
  const normalized = normalizeToCaptionProject({
    ...project,
    updatedAt: Date.now(),
    transcription: {
      ...project.transcription,
      fullText: buildTranscriptionText(project.segments),
    },
    status: computeProjectStatus({
      segments: project.segments,
      style: project.style,
      lastExportedAt: project.lastExportedAt,
    }),
  });

  try {
    const db = await openDB();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(normalized);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to write project to IndexedDB.'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write transaction aborted.'));
      });
    } finally {
      db.close();
    }
    setActiveProjectId(normalized.id);
    return { ok: true, project: normalized };
  } catch (err) {
    if (isQuotaExceededError(err)) {
      // Retry once without thumbnail if thumbnail pushed storage right over the quota edge
      if (normalized.videoMeta?.thumbnailDataUrl) {
        try {
          const slim: CaptionProject = {
            ...normalized,
            videoMeta: { ...normalized.videoMeta, thumbnailDataUrl: undefined },
          };
          const db = await openDB();
          try {
            await new Promise<void>((resolve, reject) => {
              const tx = db.transaction(STORE_NAME, 'readwrite');
              tx.objectStore(STORE_NAME).put(slim);
              tx.oncomplete = () => resolve();
              tx.onerror = () => reject(tx.error);
              tx.onabort = () => reject(tx.error);
            });
          } finally {
            db.close();
          }
          setActiveProjectId(slim.id);
          return { ok: true, project: slim };
        } catch {
          // fall through to quota error response
        }
      }
      return {
        ok: false,
        isQuotaError: true,
        error:
          'Browser local storage is full. Export a JSON backup or delete older projects in My Projects to free space.',
      };
    }

    return {
      ok: false,
      isQuotaError: false,
      error:
        err instanceof Error
          ? err.message
          : 'Could not save project locally. Check browser storage permissions.',
    };
  }
}

export async function createNewLocalProject(options?: {
  name?: string;
  style?: CaptionStyle;
  exportConfig?: ExportConfig;
  videoMeta?: ProjectVideoMetadata;
}): Promise<SaveProjectResult> {
  const existing = await listProjects('updatedAt');
  const project = buildDefaultProject({
    ...options,
    existingNames: existing.map((p) => p.name),
  });
  return saveProject(project);
}

export async function listProjects(sortBy: ProjectSortMode = 'updatedAt'): Promise<CaptionProject[]> {
  try {
    const db = await openDB();
    const rawRecords = await new Promise<Array<StoredDraft | CaptionProject>>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as Array<StoredDraft | CaptionProject>) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    const projects = rawRecords
      .filter((r) => r && r.id && r.id !== DRAFT_KEY)
      .map((r) => normalizeToCaptionProject(r));

    if (sortBy === 'name') {
      return projects.sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'createdAt') {
      return projects.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export async function getProjectById(id: string): Promise<CaptionProject | null> {
  try {
    const db = await openDB();
    const record = await new Promise<StoredDraft | CaptionProject | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as StoredDraft | CaptionProject) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record ? normalizeToCaptionProject(record) : null;
  } catch {
    return null;
  }
}

export async function renameProjectById(id: string, nextName: string): Promise<SaveProjectResult> {
  const cleaned = nextName.trim();
  if (!cleaned) {
    return { ok: false, error: 'Project name cannot be empty.' };
  }
  const existing = await getProjectById(id);
  if (!existing) {
    return { ok: false, error: 'Project was not found in local storage.' };
  }
  return saveProject({
    ...existing,
    name: cleaned.slice(0, 80),
  });
}

export async function duplicateProjectById(id: string): Promise<SaveProjectResult> {
  const existing = await getProjectById(id);
  if (!existing) {
    return { ok: false, error: 'Project was not found in local storage.' };
  }
  const all = await listProjects('updatedAt');
  const taken = new Set(all.map((p) => p.name.trim().toLowerCase()));

  let copyName = `${existing.name} (Copy)`;
  let idx = 2;
  while (taken.has(copyName.toLowerCase())) {
    copyName = `${existing.name} (Copy ${idx})`;
    idx++;
  }

  const now = Date.now();
  const clone: CaptionProject = {
    ...JSON.parse(JSON.stringify(existing)),
    id: createProjectId(),
    name: copyName,
    createdAt: now,
    updatedAt: now,
  };
  return saveProject(clone);
}

export async function deleteProjectById(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    if (getActiveProjectId() === id) {
      setActiveProjectId(null);
    }
  } catch {
    // non-fatal
  }
}

/**
 * Deletes ALL local projects and drafts from IndexedDB while keeping user custom fonts untouched
 * unless clearAllLocalData() is explicitly invoked.
 */
export async function deleteAllLocalProjects(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // non-fatal
  }
  setActiveProjectId(null);
}

// ---------------------------------------------------------------------------
// JSON Backup Export & Validated Import (never includes video binary)
// ---------------------------------------------------------------------------

export function serializeProjectBackup(project: CaptionProject): string {
  const cleanProject = normalizeToCaptionProject(project);
  const envelope: ProjectBackupEnvelope = {
    app: 'I Love Captions',
    backupFormat: 'captionflow-project-backup',
    schemaVersion: PROJECT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    includesVideoBinary: false,
    project: cleanProject,
  };
  return JSON.stringify(envelope, null, 2);
}

export function downloadProjectBackup(project: CaptionProject): string {
  const json = serializeProjectBackup(project);
  const slug =
    project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'ilovecaptions-project';
  const filename = `${slug}-backup.json`;

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

/**
 * Strictly validates an I Love Captions JSON backup string and converts it into a fresh CaptionProject
 * with a new ID so importing never overwrites existing work.
 */
export function parseAndValidateProjectBackup(rawJson: string): BackupParseResult {
  if (!rawJson || !rawJson.trim()) {
    return { valid: false, error: 'The selected backup file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      error: 'Invalid JSON syntax. The backup file appears corrupted or is not a valid JSON file.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      error: 'Incompatible backup structure. Expected an I Love Captions project backup JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const warnings: string[] = [];

  if (
    obj.backupFormat !== 'captionflow-project-backup' &&
    obj.app !== 'I Love Captions' &&
    obj.app !== 'CaptionFlow'
  ) {
    return {
      valid: false,
      error:
        'This JSON file is not an I Love Captions project backup. Please select a backup exported from I Love Captions.',
    };
  }

  if (
    typeof obj.schemaVersion === 'number' &&
    obj.schemaVersion > PROJECT_SCHEMA_VERSION
  ) {
    return {
      valid: false,
      error: `This backup uses a newer schema version (v${obj.schemaVersion}) that is incompatible with this version of I Love Captions.`,
    };
  }

  const rawProject = obj.project;
  if (!rawProject || typeof rawProject !== 'object' || Array.isArray(rawProject)) {
    return {
      valid: false,
      error: 'Corrupted backup: missing "project" payload inside the backup file.',
    };
  }

  const rp = stripDangerousKeys(rawProject as Record<string, unknown>);
  if (rp.segments !== undefined && !Array.isArray(rp.segments)) {
    return {
      valid: false,
      error: 'Corrupted backup: caption segments list is invalid.',
    };
  }
  if (Array.isArray(rp.segments) && rp.segments.length > MAX_IMPORTED_SEGMENTS) {
    warnings.push(
      `Backup contained ${rp.segments.length} segments; imported the first ${MAX_IMPORTED_SEGMENTS.toLocaleString()} segments for browser stability.`
    );
  }
  if (rp.style !== undefined && (typeof rp.style !== 'object' || rp.style === null || Array.isArray(rp.style))) {
    return {
      valid: false,
      error: 'Corrupted backup: caption style configuration is invalid.',
    };
  }

  const now = Date.now();
  const normalized = normalizeToCaptionProject({
    ...(rp as unknown as CaptionProject),
    id: createProjectId(), // Always mint a fresh ID on import
    createdAt: typeof rp.createdAt === 'number' && Number.isFinite(rp.createdAt) ? rp.createdAt : now,
    updatedAt: now,
  });

  if (normalized.videoMeta) {
    warnings.push(
      `Original video "${normalized.videoMeta.name}" is not embedded in JSON backups—you can reconnect it from your device after opening the project.`
    );
  }

  return {
    valid: true,
    project: normalized,
    warnings,
  };
}

export async function importProjectBackupFile(file: File): Promise<{
  ok: boolean;
  project?: CaptionProject;
  warnings?: string[];
  isQuotaError?: boolean;
  error?: string;
}> {
  if (!file.name.toLowerCase().endsWith('.json')) {
    return {
      ok: false,
      error: `Unsupported file "${file.name}". Please select an I Love Captions .json project backup file.`,
    };
  }
  if (file.size === 0) {
    return { ok: false, error: `"${file.name}" is empty (0 bytes).` };
  }
  if (file.size > MAX_BACKUP_FILE_BYTES) {
    return {
      ok: false,
      error: `"${file.name}" exceeds the 20 MB backup limit. Video files should be loaded in the editor, not imported as JSON backups.`,
    };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, error: `Could not read "${file.name}" from your device.` };
  }

  const parsed = parseAndValidateProjectBackup(text);
  if (!parsed.valid || !parsed.project) {
    return { ok: false, error: parsed.error || 'Could not validate project backup.' };
  }

  // Avoid duplicate name collision with existing local projects
  const existing = await listProjects('updatedAt');
  const taken = new Set(existing.map((p) => p.name.trim().toLowerCase()));
  let finalName = parsed.project.name;
  if (taken.has(finalName.toLowerCase())) {
    const baseImported = `${finalName} (Imported)`;
    if (!taken.has(baseImported.toLowerCase())) {
      finalName = baseImported;
    } else {
      let idx = 2;
      while (taken.has(`${finalName} (Imported ${idx})`.toLowerCase())) {
        idx++;
      }
      finalName = `${finalName} (Imported ${idx})`;
    }
  }

  const saveRes = await saveProject({
    ...parsed.project,
    name: finalName,
  });

  if (!saveRes.ok || !saveRes.project) {
    return {
      ok: false,
      isQuotaError: saveRes.isQuotaError,
      error: saveRes.error || 'Could not save imported project to local storage.',
    };
  }

  return {
    ok: true,
    project: saveRes.project,
    warnings: parsed.warnings,
  };
}

// ---------------------------------------------------------------------------
// Storage Usage Inspection
// ---------------------------------------------------------------------------

export async function getStorageQuotaDetails(): Promise<StorageQuotaInfo> {
  const projects = await listProjects('updatedAt');
  let approxProjectsBytes = 0;
  try {
    approxProjectsBytes = new Blob([JSON.stringify(projects)]).size;
  } catch {
    approxProjectsBytes = JSON.stringify(projects).length;
  }

  let supported = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let percentUsed: number | null = null;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') {
        supported = true;
        usageBytes = est.usage;
      }
      if (typeof est.quota === 'number' && est.quota > 0) {
        quotaBytes = est.quota;
        if (usageBytes !== null) {
          percentUsed = Math.min(100, Number(((usageBytes / quotaBytes) * 100).toFixed(2)));
        }
      }
    }
  } catch {
    // ignore unsupported estimate()
  }

  return {
    supported,
    usageBytes,
    quotaBytes,
    percentUsed,
    projectCount: projects.length,
    approxProjectsBytes,
  };
}

// ---------------------------------------------------------------------------
// Backward-compatible legacy helpers preserved so existing callers never break
// ---------------------------------------------------------------------------

export async function saveLocalDraft(draft: Omit<StoredDraft, 'id' | 'updatedAt'>): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        id: DRAFT_KEY,
        updatedAt: Date.now(),
        ...draft,
      } satisfies StoredDraft);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function loadLocalDraft(): Promise<StoredDraft | null> {
  try {
    const db = await openDB();
    const record = await new Promise<StoredDraft | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(DRAFT_KEY);
      req.onsuccess = () => resolve((req.result as StoredDraft) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function saveNamedProject(
  project: Omit<StoredDraft, 'id' | 'updatedAt'> & { id?: string; name: string }
): Promise<StoredDraft> {
  const normalized = normalizeToCaptionProject({
    ...project,
    id: project.id || createProjectId(),
    updatedAt: Date.now(),
  });
  const res = await saveProject(normalized);
  if (!res.ok || !res.project) {
    throw new Error(res.error || 'Failed to save project.');
  }
  return res.project;
}

export async function listSavedProjects(): Promise<CaptionProject[]> {
  return listProjects('updatedAt');
}

export async function loadSavedProject(id: string): Promise<CaptionProject | null> {
  return getProjectById(id);
}

export async function deleteSavedProject(id: string): Promise<void> {
  return deleteProjectById(id);
}

export async function clearAllLocalData(): Promise<void> {
  // Clear IndexedDB stores (projects + locally saved custom fonts)
  try {
    if (typeof indexedDB !== 'undefined') {
      await Promise.all(
        [DB_NAME, 'captionflow-fonts-v1'].map(
          (dbName) =>
            new Promise<void>((resolve) => {
              const req = indexedDB.deleteDatabase(dbName);
              req.onsuccess = () => resolve();
              req.onerror = () => resolve();
              req.onblocked = () => resolve();
            })
        )
      );
    }
  } catch {
    // ignore
  }

  // Clear localStorage keys owned by CaptionFlow
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('captionflow')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }

  // Clear Transformers.js cached Whisper models in Cache Storage if present
  try {
    if (typeof caches !== 'undefined') {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.toLowerCase().includes('transformers'))
          .map((name) => caches.delete(name))
      );
    }
  } catch {
    // ignore
  }
}

export async function getLocalStorageInfo(): Promise<{
  hasDraft: boolean;
  draftUpdatedAt: number | null;
  segmentCount: number;
  savedProjectCount: number;
  totalProjectSegments: number;
  latestSavedAt: number | null;
  estimatedUsageMB: number | null;
}> {
  const [draft, projects, quota] = await Promise.all([
    loadLocalDraft(),
    listProjects('updatedAt'),
    getStorageQuotaDetails(),
  ]);
  const totalProjectSegments = projects.reduce((sum, p) => sum + p.segments.length, 0);
  const latestProjectUpdatedAt = projects.length > 0 ? projects[0].updatedAt : null;
  const latestSavedAt =
    draft?.updatedAt && latestProjectUpdatedAt
      ? Math.max(draft.updatedAt, latestProjectUpdatedAt)
      : latestProjectUpdatedAt ?? draft?.updatedAt ?? null;
  return {
    hasDraft: Boolean(draft && draft.segments.length > 0),
    draftUpdatedAt: draft?.updatedAt ?? null,
    segmentCount: draft?.segments.length ?? 0,
    savedProjectCount: projects.length,
    totalProjectSegments,
    latestSavedAt,
    estimatedUsageMB:
      quota.usageBytes !== null ? Number((quota.usageBytes / (1024 * 1024)).toFixed(2)) : null,
  };
}
