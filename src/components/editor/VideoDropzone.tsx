import React, { useRef, useState } from 'react';
import { Upload, Film, AlertCircle, ShieldCheck, RefreshCw, Trash2 } from 'lucide-react';
import { VideoMetadata } from '../../types/caption';
import {
  extractVideoMetadata,
  formatBytes,
  formatDuration,
  getDeviceResourceHint,
} from '../../lib/audioExtractor';

interface VideoDropzoneProps {
  video: VideoMetadata | null;
  onVideoLoaded: (meta: VideoMetadata) => void;
  onRemoveVideo: () => void;
  compact?: boolean;
}

export const VideoDropzone: React.FC<VideoDropzoneProps> = ({
  video,
  onVideoLoaded,
  onRemoveVideo,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setLoadingProgress(10);
    try {
      const meta = await extractVideoMetadata(file, (pct) => setLoadingProgress(pct));
      onVideoLoaded(meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the selected video file.');
    } finally {
      setLoadingProgress(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  if (video && compact) {
    const resourceHint = getDeviceResourceHint(video.sizeBytes, video.duration);
    return (
      <div className="bg-[#12141C] border-b border-white/[0.08] px-safe">
        <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-2 sm:gap-3 px-2.5 sm:px-4 py-1.5 sm:py-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            {video.thumbnailDataUrl ? (
              <img
                src={video.thumbnailDataUrl}
                alt={`Thumbnail of ${video.name}`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="hidden sm:block w-11 h-7 rounded object-cover border border-white/10 shrink-0"
              />
            ) : (
              <div className="hidden sm:flex w-11 h-7 rounded bg-[#1A1D28] border border-white/10 items-center justify-center shrink-0">
                <Film className="w-3.5 h-3.5 text-slate-400" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium text-white truncate">
                {video.name}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-400 font-mono tabular-nums truncate">
                {video.width}×{video.height} · {formatDuration(video.duration)} ·{' '}
                {formatBytes(video.sizeBytes)}
                {resourceHint.willUseChunkedStreaming ? ' · Streaming' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <input
              ref={inputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/*,.mp4,.mov,.webm,.m4v,.mkv,.ogv,.avi,.3gp"
              onChange={(e) => void handleFile(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              aria-label="Replace video file"
              title="Replace video file"
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] sm:min-h-[32px] min-w-[36px] sm:min-w-0 px-2 sm:px-3 py-1 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Replace</span>
            </button>
            <button
              type="button"
              onClick={onRemoveVideo}
              aria-label="Remove video file"
              title="Remove video file"
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] sm:min-h-[32px] min-w-[36px] sm:min-w-0 px-2 sm:px-3 py-1 rounded-lg text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Remove</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative rounded-2xl border-2 border-dashed p-5 sm:p-10 text-center transition-all ${
          dragging
            ? 'border-indigo-400 bg-indigo-500/10'
            : 'border-white/[0.14] bg-[#12141C] hover:border-white/[0.24]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/*,.mp4,.mov,.webm,.m4v,.mkv,.ogv,.avi,.3gp"
          onChange={(e) => void handleFile(e.target.files?.[0])}
          className="hidden"
        />

        <div className="mx-auto w-14 h-14 rounded-xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center mb-5">
          <Upload className="w-6 h-6 text-indigo-300" />
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-bold text-white mb-2">
          Drop your video to start captioning
        </h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
          No artificial file size limits or daily quotas. Supports MP4, MOV, WebM, M4V, MKV, and
          browser-supported codecs processed locally on your device.
        </p>

        {loadingProgress !== null ? (
          <div className="max-w-xs mx-auto space-y-2">
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-blue-400 transition-all duration-150"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            <p className="text-xs text-slate-300 font-mono tabular-nums">
              Inspecting local video ({loadingProgress}%)...
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-sm whitespace-nowrap"
            >
              <Film className="w-4 h-4" />
              Browse Video File
            </button>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-white/[0.06] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
            100% Private Local Processing
          </span>
          <span aria-hidden="true">·</span>
          <span>No Artificial Upload Caps</span>
          <span aria-hidden="true">·</span>
          <span>No Account Needed</span>
          <span aria-hidden="true">·</span>
          <span>Zero Watermarks</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-200"
        >
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-rose-100">Could not load video</p>
            <p className="text-xs text-rose-200/80 mt-0.5">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
};
