export interface CaptionWord {
  id: string;
  text: string;
  start: number; // seconds
  end: number;   // seconds
  customColor?: string;
  emphasized?: boolean;
}

export type SubtitleTrackType = 'primary' | 'secondary' | 'translated' | 'overlay';

export interface SubtitleTrack {
  id: string;
  type: SubtitleTrackType;
  name: string;
  shortName: string;
  color: string;
  visible: boolean;
  locked: boolean;
  /** Optional vertical placement % override so secondary/translated/overlay tracks don't collide on screen */
  verticalOffsetOverride?: number;
  /** Relative font scale multiplier (1.0 for primary) */
  fontScale?: number;
}

export interface CaptionSegment {
  id: string;
  trackId?: string; // defaults to 'primary'
  start: number; // seconds
  end: number;   // seconds
  text: string;
  words: CaptionWord[];
  /**
   * True only when word timestamps come from real per-word alignment (e.g., Whisper word-level ASR
   * or explicit word-timed demo captions). False/undefined for sentence-level SRT/VTT or phrase fallbacks.
   */
  hasWordTimestamps?: boolean;
}

export type CaptionAnimationMode =
  | 'none'
  | 'fade-in'
  | 'fade-out'
  | 'fade'
  | 'pop-in'
  | 'pop'
  | 'bounce'
  | 'slide-up'
  | 'slide-down'
  | 'zoom-in'
  | 'typewriter'
  | 'word-highlight'
  | 'karaoke'
  | 'highlight-box'
  | 'word-by-word'
  | 'shake'
  | 'glitch';

export type CaptionColorEffect =
  | 'solid'
  | 'gradient'
  | 'animated-gradient'
  | 'rainbow'
  | 'rgb-split'
  | 'fire'
  | 'dual-color';

export type CaptionPresetCategory = 'Viral' | 'Podcast' | 'Gaming' | 'Premium' | 'Creative';

export type CaptionAlignment = 'left' | 'center' | 'right';
export type CaptionPosition = 'top' | 'middle' | 'bottom';
export type CaptionTextTransform = 'none' | 'uppercase' | 'lowercase';

export type FontCategory =
  | 'Bold & Viral'
  | 'Modern Sans Serif'
  | 'Classic'
  | 'Elegant'
  | 'Handwritten'
  | 'Display'
  | 'Gaming'
  | 'Minimal'
  | 'Cinematic';

export type SupportedFontFormat = 'ttf' | 'otf' | 'woff' | 'woff2';

export interface CustomFontRecord {
  id: string;
  family: string;
  fileName: string;
  format: SupportedFontFormat;
  sizeBytes: number;
  uploadedAt: number;
  /** True if stored in IndexedDB; false if kept in memory for current session only due to storage limits */
  persisted: boolean;
}

export interface FontLibraryItem {
  id: string;
  family: string;
  label: string;
  category: FontCategory;
  fallbackStack: string;
  previewWeight: number;
  source: 'library' | 'custom';
  format?: SupportedFontFormat;
  fileName?: string;
  sizeBytes?: number;
  persisted?: boolean;
  tags: string[];
}

export interface CaptionStyle {
  presetId: string;
  fontFamily: string;
  fontSize: number; // relative base px at 1080p height (e.g., 24–96)
  fontWeight: number; // 300–900
  italic: boolean;
  uppercase: boolean;
  /** Optional explicit text case transform; when undefined, falls back to uppercase boolean */
  textTransform?: CaptionTextTransform;
  textColor: string;
  highlightColor: string;
  secondaryColor?: string; // used by dual-color dialogue / alternating highlights
  highlightBgColor: string;
  backgroundColor: string;
  backgroundOpacity: number; // 0 to 1
  backgroundPaddingX: number;
  backgroundPaddingY: number;
  backgroundRadius: number;
  borderColor?: string;
  borderWidth?: number; // 0 to 6
  glassBackdrop?: boolean;
  outlineColor: string;
  outlineWidth: number; // 0 to 14
  outlineOnly?: boolean;
  shadowColor: string;
  shadowBlur: number; // 0 to 40
  shadowOffsetX?: number; // -16 to 16
  shadowOffsetY: number; // -16 to 16
  shadow3dDepth?: number; // 0 to 8 layered 3D extrusion steps
  glowColor?: string;
  glowIntensity: number; // 0 to 36
  gradientEnabled: boolean;
  gradientFrom: string;
  gradientTo: string;
  colorEffect?: CaptionColorEffect;
  letterSpacing: number; // px
  wordSpacing?: number; // extra px between words (-4 to 24, default 0)
  lineHeight: number; // multiplier e.g. 1.0 to 1.8
  alignment: CaptionAlignment;
  position: CaptionPosition;
  verticalOffset: number; // 8 to 92 (% from top)
  horizontalOffset?: number; // 10 to 90 (% from left, default 50)
  maxWordsPerLine: number;
  animationMode: CaptionAnimationMode;
  animationSpeed?: number; // 0.5 to 2.5 (default 1.0)
}

export interface CaptionPreset {
  id: string;
  name: string;
  category: CaptionPresetCategory;
  description: string;
  sampleLine: string;
  tags?: string[];
  style: CaptionStyle;
}

export interface VideoMetadata {
  file: File;
  url: string;
  name: string;
  sizeBytes: number;
  duration: number;
  width: number;
  height: number;
  mimeType: string;
  thumbnailDataUrl: string;
  /** Detected source frame rate when available (e.g. 24, 25, 30, 50, 60) */
  detectedFps?: number;
  /** Whether the source video appears to contain an audio track (undefined if unknown until decode) */
  hasAudio?: boolean;
}

export type WhisperModelId =
  | 'Xenova/whisper-tiny.en'
  | 'Xenova/whisper-tiny'
  | 'Xenova/whisper-base';

export interface WhisperModelOption {
  id: WhisperModelId;
  label: string;
  sizeLabel: string;
  languages: string;
  description: string;
  multilingual: boolean;
}

export type TranscriptionStatus =
  | 'idle'
  | 'extracting-audio'
  | 'loading-model'
  | 'transcribing'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'error';

export interface TranscriptionProgress {
  status: TranscriptionStatus;
  progress: number; // 0-100
  message: string;
  processingMode?: 'direct' | 'workerfs-chunked' | 'stream-capture';
  fileProgress?: {
    file: string;
    loadedMB: number;
    totalMB: number;
    percent: number;
  };
  chunkInfo?: {
    current: number;
    total: number;
    processedSeconds?: number;
    totalSeconds?: number;
  };
  canResume?: boolean;
  resumeFromChunk?: number;
  resumeFromSeconds?: number;
  detectedLanguage?: string;
  detectedLanguageConfidence?: number; // 0-100 when auto-detected via Whisper logits
  hasWordTimestamps?: boolean;
  modelLoaded?: boolean;
  error?: string;
}

export type ExportResolution = 'original' | '2160p' | '1440p' | '1080p' | '720p' | '480p';

export type ExportFps = 'original' | 24 | 25 | 30 | 50 | 60;

export type ExportQuality = 'high' | 'balanced' | 'compact';

export type ExportAspectRatio =
  | 'original'
  | '9:16'
  | '16:9'
  | '1:1'
  | '4:5'
  | '5:4'
  | '4:3'
  | '3:4'
  | '3:2'
  | '2:3'
  | '21:9'
  | '9:21'
  | 'custom';

export type VideoFramingMode = 'cover' | 'contain-blur' | 'contain-color';

export interface ExportConfig {
  resolution: ExportResolution;
  fps: ExportFps;
  quality: ExportQuality;
  aspectRatio: ExportAspectRatio;
  customWidth: number;
  customHeight: number;
  format: 'mp4' | 'webm';
  includeCaptions: boolean;
  fitMode: VideoFramingMode;
  backgroundColor: string;
  blurIntensity: number; // 8 to 40 px
}

export type ExportStatus =
  | 'idle'
  | 'preparing'
  | 'rendering'
  | 'encoding-mp4'
  | 'completed'
  | 'cancelled'
  | 'error';

export interface AudioSettings {
  /** Output volume percentage from 0 to 200 (100 = original volume, 200 = +6 dB boost) */
  volume: number;
  /** Quick mute toggle (preserves previous volume so unmuting restores cleanly) */
  muted: boolean;
  /** Include original video audio track in preview and export (false = export without audio) */
  originalAudioEnabled: boolean;
  /** Enable smooth audio fade-in at the start of the video */
  fadeInEnabled: boolean;
  /** Fade-in duration in seconds (0.1 to 15) */
  fadeInDuration: number;
  /** Enable smooth audio fade-out at the end of the video */
  fadeOutEnabled: boolean;
  /** Fade-out duration in seconds (0.1 to 15) */
  fadeOutDuration: number;
}

export interface ExportProgress {
  status: ExportStatus;
  progress: number; // 0-100
  message: string;
  stageLabel?: string;
  outputUrl?: string;
  outputFilename?: string;
  outputMimeType?: string;
  outputSizeBytes?: number;
  outputWidth?: number;
  outputHeight?: number;
  outputFps?: number;
  audioPreserved?: boolean;
  audioSummary?: string;
  engineUsed?: 'ffmpeg-wasm-mp4' | 'native-mp4' | 'webm-direct';
  usedFallbackFormat?: boolean;
  error?: string;
  suggestedAlternative?: {
    label: string;
    patch: Partial<ExportConfig>;
  };
}

export type ProjectStatus = 'draft' | 'transcribed' | 'styled' | 'exported';

export interface ProjectVideoMetadata {
  name: string;
  sizeBytes: number;
  duration: number;
  width: number;
  height: number;
  mimeType: string;
  thumbnailDataUrl?: string;
  detectedFps?: number;
  hasAudio?: boolean;
}

export interface ProjectTranscriptionData {
  fullText: string;
  selectedModel: WhisperModelId;
  selectedLanguage: string;
  detectedLanguage?: string;
  hasWordTimestamps?: boolean;
}

export interface ProjectEditorSettings {
  showSafeGuides: boolean;
  playbackRate: number;
  activeTrackId: string;
  lastPlayheadTime?: number;
}

export interface CaptionProject {
  id: string;
  schemaVersion: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  status: ProjectStatus;
  videoMeta?: ProjectVideoMetadata;
  transcription: ProjectTranscriptionData;
  segments: CaptionSegment[];
  tracks: SubtitleTrack[];
  style: CaptionStyle;
  exportConfig: ExportConfig;
  audioSettings?: AudioSettings;
  editorSettings: ProjectEditorSettings;
  lastExportedAt?: number;
}

export interface ProjectBackupEnvelope {
  app: 'I Love Captions' | 'CaptionFlow';
  backupFormat: 'captionflow-project-backup';
  schemaVersion: number;
  exportedAt: string;
  includesVideoBinary: false;
  project: CaptionProject;
}

export interface StorageQuotaInfo {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  percentUsed: number | null;
  projectCount: number;
  approxProjectsBytes: number;
}

