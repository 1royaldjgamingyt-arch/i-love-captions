import React from 'react';
import {
  ArrowLeftRight,
  Crop,
  Eye,
  EyeOff,
  Maximize,
  Palette,
  Sparkles,
} from 'lucide-react';
import {
  ASPECT_RATIO_OPTIONS,
  BACKGROUND_COLOR_SWATCHES,
  clampEvenDimension,
  computeTargetDimensions,
} from '../../data/aspectRatios';
import { ExportConfig, VideoFramingMode, VideoMetadata } from '../../types/caption';

interface AspectRatioPanelProps {
  config: ExportConfig;
  video: VideoMetadata;
  showSafeGuides: boolean;
  onToggleSafeGuides: () => void;
  onChange: (next: ExportConfig) => void;
}

/**
 * Renders a crisp proportional miniature frame icon reflecting the exact geometry of an aspect ratio.
 */
const RatioFrameSilhouette: React.FC<{
  ratioW: number;
  ratioH: number;
  active: boolean;
}> = ({ ratioW, ratioH, active }) => {
  const maxBox = 28;
  const r = ratioW / Math.max(0.1, ratioH);
  let w = maxBox;
  let h = maxBox;
  if (r >= 1) {
    w = maxBox;
    h = Math.max(9, Math.round(maxBox / r));
  } else {
    h = maxBox;
    w = Math.max(9, Math.round(maxBox * r));
  }

  return (
    <div className="w-8 h-8 flex items-center justify-center shrink-0">
      <div
        style={{ width: `${w}px`, height: `${h}px` }}
        className={`rounded-[3px] border transition-colors ${
          active
            ? 'border-indigo-300 bg-indigo-500/25'
            : 'border-slate-500/70 bg-white/[0.04]'
        }`}
      />
    </div>
  );
};

export const AspectRatioPanel: React.FC<AspectRatioPanelProps> = ({
  config,
  video,
  showSafeGuides,
  onToggleSafeGuides,
  onChange,
}) => {
  const targetDims = computeTargetDimensions(
    video.width,
    video.height,
    config.resolution,
    config.aspectRatio,
    config.customWidth,
    config.customHeight
  );

  const update = (patch: Partial<ExportConfig>) => {
    onChange({ ...config, ...patch });
  };

  const handleSwapCustom = () => {
    update({
      customWidth: config.customHeight,
      customHeight: config.customWidth,
    });
  };

  const customRatioDisplay = (() => {
    const w = Math.max(1, config.customWidth || 1080);
    const h = Math.max(1, config.customHeight || 1920);
    return `${(w / h).toFixed(2)}:1`;
  })();

  const framingOptions: Array<{
    id: VideoFramingMode;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'cover',
      label: 'Crop to Fill',
      desc: 'Fills frame proportionally with zero bars',
      icon: Crop,
    },
    {
      id: 'contain-blur',
      label: 'Fit + Blur BG',
      desc: 'Full video preserved over blurred backdrop',
      icon: Sparkles,
    },
    {
      id: 'contain-color',
      label: 'Fit + Color Fill',
      desc: 'Full video preserved over solid color fill',
      icon: Palette,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-5 text-xs">
      {/* Live Output Summary & Safe Area Guide Toggle */}
      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0D0F16] border border-white/[0.07]">
        <div>
          <p className="text-[11px] text-slate-400">Output Frame</p>
          <p className="font-mono tabular-nums text-xs font-semibold text-white mt-0.5">
            {targetDims.width} × {targetDims.height} px
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSafeGuides}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
            showSafeGuides
              ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
              : 'border-white/10 bg-[#171A25] text-slate-300 hover:text-white'
          }`}
        >
          {showSafeGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          Safe Area
        </button>
      </div>

      {/* Original Source Option + All 12 Supported Aspect Ratios */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-slate-200 font-semibold">Aspect Ratio</h3>
          <span className="text-[11px] text-slate-500">12 formats + source</span>
        </div>

        {/* Source Original Button */}
        <button
          type="button"
          onClick={() => update({ aspectRatio: 'original' })}
          className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${
            config.aspectRatio === 'original'
              ? 'border-indigo-400 bg-indigo-500/12'
              : 'border-white/[0.08] bg-[#161924] hover:border-white/[0.2]'
          }`}
        >
          <RatioFrameSilhouette
            ratioW={video.width}
            ratioH={video.height}
            active={config.aspectRatio === 'original'}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white">Original Video</span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                {video.width}×{video.height}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Match source dimensions</p>
          </div>
        </button>

        {/* 12 Visual Aspect Ratio Cards */}
        <div className="grid grid-cols-2 gap-2">
          {ASPECT_RATIO_OPTIONS.map((opt) => {
            const active = config.aspectRatio === opt.id;
            const previewW = opt.id === 'custom' ? config.customWidth : opt.ratioW;
            const previewH = opt.id === 'custom' ? config.customHeight : opt.ratioH;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => update({ aspectRatio: opt.id })}
                className={`flex flex-col items-start gap-2 p-2.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-indigo-400 bg-indigo-500/12'
                    : 'border-white/[0.08] bg-[#161924] hover:border-white/[0.2]'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1">
                  <RatioFrameSilhouette ratioW={previewW} ratioH={previewH} active={active} />
                  <span
                    className={`font-mono tabular-nums text-xs font-bold ${
                      active ? 'text-indigo-200' : 'text-white'
                    }`}
                  >
                    {opt.label}
                  </span>
                </div>
                <div className="w-full min-w-0">
                  <p className="text-[11px] text-slate-300 font-medium truncate">{opt.platform}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Aspect Ratio Width & Height Inputs */}
        {config.aspectRatio === 'custom' && (
          <div className="p-3 rounded-xl bg-[#0D0F16] border border-indigo-400/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">Custom Dimensions</span>
              <span className="font-mono tabular-nums text-[11px] text-indigo-300">
                Ratio {customRatioDisplay}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400 block">Width (px)</span>
                <input
                  type="number"
                  min={240}
                  max={3840}
                  step={2}
                  value={config.customWidth}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (!Number.isNaN(raw)) {
                      update({ customWidth: raw });
                    }
                  }}
                  onBlur={() =>
                    update({ customWidth: clampEvenDimension(config.customWidth, 240, 3840) })
                  }
                  className="w-full rounded-lg bg-[#171A25] border border-white/10 px-2.5 py-1.5 font-mono tabular-nums text-xs text-white focus:border-indigo-400 focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={handleSwapCustom}
                title="Swap width and height"
                aria-label="Swap custom width and height"
                className="mb-0.5 p-2 rounded-lg bg-[#171A25] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-400 block">Height (px)</span>
                <input
                  type="number"
                  min={240}
                  max={3840}
                  step={2}
                  value={config.customHeight}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (!Number.isNaN(raw)) {
                      update({ customHeight: raw });
                    }
                  }}
                  onBlur={() =>
                    update({ customHeight: clampEvenDimension(config.customHeight, 240, 3840) })
                  }
                  className="w-full rounded-lg bg-[#171A25] border border-white/10 px-2.5 py-1.5 font-mono tabular-nums text-xs text-white focus:border-indigo-400 focus:outline-none"
                />
              </label>
            </div>

            <p className="text-[11px] text-slate-500">
              Range: 240–3840 px (up to 4K). Automatically snapped to even pixels for H.264 MP4
              compatibility.
            </p>
          </div>
        )}
      </section>

      {/* Video Framing: Crop-to-Fill vs Fit + Blur vs Fit + Background Fill */}
      <section className="space-y-2.5 pt-4 border-t border-white/[0.06]">
        <div className="flex items-center justify-between">
          <h3 className="text-slate-200 font-semibold flex items-center gap-1.5">
            <Maximize className="w-3.5 h-3.5 text-indigo-400" />
            Video Framing
          </h3>
          <span className="text-[11px] text-slate-500">Never stretches video</span>
        </div>

        <div className="space-y-2">
          {framingOptions.map(({ id, label, desc, icon: Icon }) => {
            const active = config.fitMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => update({ fitMode: id })}
                className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-indigo-400 bg-indigo-500/12'
                    : 'border-white/[0.08] bg-[#161924] hover:border-white/[0.18]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    active ? 'text-indigo-300' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <p className="font-semibold text-white">{label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Blur Intensity Slider when Fit + Blur is active */}
        {config.fitMode === 'contain-blur' && (
          <div className="p-3 rounded-xl bg-[#0D0F16] border border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-300 font-medium">Background Blur Strength</label>
              <span className="font-mono tabular-nums text-slate-400">{config.blurIntensity}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={40}
              step={2}
              value={config.blurIntensity}
              onChange={(e) => update({ blurIntensity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
        )}

        {/* Background Fill Color Picker when Fit + Color Fill is active */}
        {config.fitMode === 'contain-color' && (
          <div className="p-3 rounded-xl bg-[#0D0F16] border border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-medium">Background Fill Color</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <span className="font-mono text-[11px] text-slate-400 uppercase">
                  {config.backgroundColor}
                </span>
                <input
                  type="color"
                  aria-label="Custom background fill color"
                  value={config.backgroundColor}
                  onChange={(e) => update({ backgroundColor: e.target.value })}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {BACKGROUND_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  aria-label={`Set background fill to ${swatch.label}`}
                  onClick={() => update({ backgroundColor: swatch.hex })}
                  style={{ backgroundColor: swatch.hex }}
                  className={`w-6 h-6 rounded-md border transition-transform hover:scale-110 ${
                    config.backgroundColor.toLowerCase() === swatch.hex.toLowerCase()
                      ? 'border-indigo-400 ring-2 ring-indigo-500/40'
                      : 'border-white/25'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
