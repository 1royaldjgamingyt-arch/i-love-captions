import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  ChevronRight,
  Clock,
  Crop,
  Italic,
  Palette,
  RotateCcw,
  Search,
  Sliders,
  Star,
  Type,
  X,
} from 'lucide-react';
import {
  CAPTION_ANIMATION_OPTIONS,
  CAPTION_PRESETS,
  CAPTION_PRESET_CATEGORIES,
  getAnimationLabel,
  getPresetById,
  resolvePresetId,
} from '../../data/presets';
import {
  CaptionAnimationMode,
  CaptionPresetCategory,
  CaptionStyle,
  CaptionTextTransform,
  CustomFontRecord,
  ExportConfig,
  VideoMetadata,
} from '../../types/caption';
import {
  loadFavoriteStyleIds,
  loadRecentStyleIds,
  recordRecentStyleId,
  toggleFavoriteStyleId,
} from '../../lib/stylePreferences';
import {
  FontAvailabilityStatus,
  quoteFontFamily,
  resolveTextTransform,
} from '../../lib/fontManager';
import { AspectRatioPanel } from './AspectRatioPanel';
import { FontLibraryPanel } from './FontLibraryPanel';
import { StylePreviewThumbnail } from '../StylePreviewThumbnail';

export type RightPanelTab = 'presets' | 'fonts' | 'ratio' | 'customize';

interface CaptionStylePanelProps {
  activeTab: RightPanelTab;
  onTabChange: (tab: RightPanelTab) => void;
  style: CaptionStyle;
  onChange: (next: CaptionStyle) => void;
  video: VideoMetadata;
  exportConfig: ExportConfig;
  onExportConfigChange: (next: ExportConfig) => void;
  showSafeGuides: boolean;
  onToggleSafeGuides: () => void;
  hasWordTimestamps?: boolean;
  hasCaptions?: boolean;
  previewSampleText?: string;
  customFonts: CustomFontRecord[];
  fontAvailabilityMap: Record<string, FontAvailabilityStatus>;
  isProbingFonts: boolean;
  isCurrentFontMissing: boolean;
  onSelectFont: (family: string) => void;
  onCustomFontsChange: (
    records: CustomFontRecord[],
    addedFamily?: string,
    removedFamily?: string
  ) => void;
  onRetryFontAvailability: (family?: string) => void;
  onOpenFontSheet: () => void;
}

type GalleryFilter = 'All' | 'Favorites' | 'Recent' | CaptionPresetCategory;

const FONT_WEIGHTS = [
  { value: 300, label: 'Light (300)' },
  { value: 400, label: 'Regular (400)' },
  { value: 500, label: 'Medium (500)' },
  { value: 600, label: 'SemiBold (600)' },
  { value: 700, label: 'Bold (700)' },
  { value: 800, label: 'ExtraBold (800)' },
  { value: 900, label: 'Black (900)' },
];

export const CaptionStylePanel: React.FC<CaptionStylePanelProps> = ({
  activeTab,
  onTabChange,
  style,
  onChange,
  video,
  exportConfig,
  onExportConfigChange,
  showSafeGuides,
  onToggleSafeGuides,
  hasWordTimestamps = false,
  hasCaptions = false,
  previewSampleText,
  customFonts,
  fontAvailabilityMap,
  isProbingFonts,
  isCurrentFontMissing,
  onSelectFont,
  onCustomFontsChange,
  onRetryFontAvailability,
  onOpenFontSheet,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteStyleIds());
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentStyleIds());

  const activePresetId = resolvePresetId(style.presetId);
  const activePreset = useMemo(() => getPresetById(activePresetId), [activePresetId]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = CAPTION_PRESETS;
    if (filter === 'Favorites') {
      list = CAPTION_PRESETS.filter((p) => favoriteIds.includes(p.id));
    } else if (filter === 'Recent') {
      list = recentIds
        .map((id) => CAPTION_PRESETS.find((p) => p.id === id))
        .filter((p): p is (typeof CAPTION_PRESETS)[number] => Boolean(p));
    } else if (filter !== 'All') {
      list = CAPTION_PRESETS.filter((p) => p.category === filter);
    }

    if (!q) return list;

    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.style.fontFamily.toLowerCase().includes(q) ||
        getAnimationLabel(p.style.animationMode).toLowerCase().includes(q) ||
        (p.tags ?? []).some((tag) => tag.toLowerCase().includes(q))
    );
  }, [filter, searchQuery, favoriteIds, recentIds]);

  const update = (patch: Partial<CaptionStyle>) => {
    onChange({ ...style, ...patch });
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    onChange({
      ...preset.style,
      verticalOffset: style.verticalOffset,
      horizontalOffset: style.horizontalOffset ?? 50,
    });
    setRecentIds(recordRecentStyleId(preset.id));
  };

  const handleToggleFavorite = (e: React.MouseEvent, presetId: string) => {
    e.stopPropagation();
    setFavoriteIds(toggleFavoriteStyleId(presetId));
  };

  const horizontalOffset = typeof style.horizontalOffset === 'number' ? style.horizontalOffset : 50;
  const wordSpacing = typeof style.wordSpacing === 'number' ? style.wordSpacing : 0;
  const animationSpeed = typeof style.animationSpeed === 'number' ? style.animationSpeed : 1;
  const shadow3dDepth = typeof style.shadow3dDepth === 'number' ? style.shadow3dDepth : 0;
  const shadowOffsetX = typeof style.shadowOffsetX === 'number' ? style.shadowOffsetX : 0;
  const textTransform = resolveTextTransform(style);

  const selectedAnimMeta = CAPTION_ANIMATION_OPTIONS.find(
    (opt) => opt.value === style.animationMode || (style.animationMode === 'pop' && opt.value === 'pop-in')
  );

  return (
    <div className="flex flex-col h-full bg-[#11131B] text-slate-200">
      {/* 4-Tab Switcher: Styles, Fonts, Ratio, Type */}
      <div className="p-2.5 border-b border-white/[0.08]">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0B0C10] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => onTabChange('presets')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'presets'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            Styles
          </button>
          <button
            type="button"
            onClick={() => onTabChange('fonts')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'fonts'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Type className="w-3.5 h-3.5 shrink-0" />
            Fonts
          </button>
          <button
            type="button"
            onClick={() => onTabChange('ratio')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'ratio'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Crop className="w-3.5 h-3.5 shrink-0" />
            Ratio
          </button>
          <button
            type="button"
            onClick={() => onTabChange('customize')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'customize'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            Type
          </button>
        </div>
      </div>

      {/* TAB 1: 35+ CATEGORIZED STYLE GALLERY WITH SEARCH, FAVORITES & RECENT */}
      {activeTab === 'presets' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-3 pb-2.5 space-y-2.5 border-b border-white/[0.06]">
            {/* Search input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 37 styles, fonts, effects..."
                aria-label="Search caption styles"
                className="w-full pl-8 pr-8 py-2 rounded-lg bg-[#0B0C10] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear style search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category & Collection Filter Bar */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'All', label: `All (${CAPTION_PRESETS.length})` },
                  { id: 'Favorites', label: `Saved${favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}` },
                  { id: 'Recent', label: 'Recent' },
                  ...CAPTION_PRESET_CATEGORIES.map((c) => ({ id: c, label: c })),
                ] as { id: GalleryFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-white/14 text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                  }`}
                >
                  {tab.id === 'Favorites' && <Star className="w-3 h-3" />}
                  {tab.id === 'Recent' && <Clock className="w-3 h-3" />}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Active selected style summary */}
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span className="truncate">
                Selected: <strong className="text-slate-100">{activePreset.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => onTabChange('customize')}
                className="text-indigo-300 hover:text-indigo-200 font-medium whitespace-nowrap shrink-0 ml-2"
              >
                Fine-tune
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {filteredPresets.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <p className="text-xs font-medium text-slate-300">
                  {filter === 'Favorites'
                    ? 'No saved styles yet'
                    : filter === 'Recent'
                    ? 'No recently used styles yet'
                    : 'No caption styles match your search'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {filter === 'Favorites'
                    ? 'Tap the star icon on any style to pin it here for quick access.'
                    : filter === 'Recent'
                    ? 'Select any caption style to build your recent history.'
                    : 'Try searching by category (Viral, Gaming, Podcast) or animation name.'}
                </p>
                {(filter !== 'All' || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('All');
                      setSearchQuery('');
                    }}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white transition-colors"
                  >
                    Show All Styles
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                {filteredPresets.map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  const isFav = favoriteIds.includes(preset.id);

                  return (
                    <div
                      key={preset.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectPreset(preset.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectPreset(preset.id);
                        }
                      }}
                      className={`group relative text-left rounded-xl p-2.5 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        isSelected
                          ? 'border-indigo-400 bg-indigo-500/12'
                          : 'border-white/[0.08] bg-[#161924] hover:border-white/[0.22]'
                      }`}
                    >
                      <StylePreviewThumbnail preset={preset} compact className="mb-2" />

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isSelected && (
                              <Check
                                className="w-3.5 h-3.5 text-indigo-400 shrink-0"
                                aria-label="Selected style"
                              />
                            )}
                            <span className="text-xs font-semibold text-white truncate">
                              {preset.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {preset.category} · {getAnimationLabel(preset.style.animationMode)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleToggleFavorite(e, preset.id)}
                          aria-label={
                            isFav
                              ? `Remove ${preset.name} from favorites`
                              : `Save ${preset.name} to favorites`
                          }
                          className={`p-1.5 rounded-md transition-colors shrink-0 ${
                            isFav
                              ? 'text-amber-400 hover:bg-amber-400/10'
                              : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.06]'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PROFESSIONAL FONT LIBRARY & CUSTOM FONT UPLOAD */}
      {activeTab === 'fonts' && (
        <FontLibraryPanel
          selectedFontFamily={style.fontFamily}
          captionStyle={style}
          previewSampleText={previewSampleText}
          customFonts={customFonts}
          availabilityMap={fontAvailabilityMap}
          isProbingFonts={isProbingFonts}
          isCurrentFontMissing={isCurrentFontMissing}
          onSelectFont={onSelectFont}
          onCustomFontsChange={onCustomFontsChange}
          onRetryFontAvailability={onRetryFontAvailability}
        />
      )}

      {/* TAB 3: COMPLETE ASPECT RATIO & FRAMING SYSTEM */}
      {activeTab === 'ratio' && (
        <AspectRatioPanel
          config={exportConfig}
          video={video}
          showSafeGuides={showSafeGuides}
          onToggleSafeGuides={onToggleSafeGuides}
          onChange={onExportConfigChange}
        />
      )}

      {/* TAB 3: COMPLETE 14-CONTROL TYPOGRAPHY, ANIMATION & STYLE CUSTOMIZATION */}
      {activeTab === 'customize' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 truncate">
              Style: <strong className="text-slate-100">{activePreset.name}</strong>
            </span>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...activePreset.style,
                  horizontalOffset: 50,
                })
              }
              className="inline-flex items-center gap-1 text-indigo-300 hover:text-indigo-200 transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* 1. Typography: Font Picker Trigger, Weight, Italic, Case (Normal/UPPER/lower), Size, Spacing */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-slate-300 font-medium">Typography</label>
              <button
                type="button"
                onClick={onOpenFontSheet}
                className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200 transition-colors"
              >
                Upload / Browse All
              </button>
            </div>

            {/* Active Font Family Card Button -> opens responsive Font Library */}
            <button
              type="button"
              onClick={onOpenFontSheet}
              aria-label={`Change font family. Current font: ${style.fontFamily}`}
              className={`w-full min-h-[52px] flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                isCurrentFontMissing
                  ? 'bg-amber-500/10 border-amber-400/35 hover:border-amber-300'
                  : 'bg-[#171A25] border-white/10 hover:border-indigo-400/60'
              }`}
            >
              <div className="min-w-0">
                <p
                  style={{
                    fontFamily: `${quoteFontFamily(style.fontFamily)}, sans-serif`,
                    fontStyle: style.italic ? 'italic' : 'normal',
                  }}
                  className="text-sm font-semibold text-white truncate"
                >
                  {style.fontFamily}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {isCurrentFontMissing ? (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      Font unavailable · Using fallback
                    </span>
                  ) : (
                    <span>
                      Weight {style.fontWeight} · {style.fontSize}px
                      {customFonts.some(
                        (f) => f.family.toLowerCase() === style.fontFamily.toLowerCase()
                      )
                        ? ' · Custom upload'
                        : ''}
                    </span>
                  )}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <div className="grid grid-cols-[1fr_auto] gap-2">
              <select
                aria-label="Font weight"
                value={style.fontWeight}
                onChange={(e) => update({ fontWeight: Number(e.target.value) })}
                className="min-h-[40px] rounded-lg bg-[#171A25] border border-white/10 px-2.5 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                {FONT_WEIGHTS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => update({ italic: !style.italic })}
                aria-label="Toggle italic"
                aria-pressed={style.italic}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border transition-colors whitespace-nowrap ${
                  style.italic
                    ? 'bg-indigo-500/20 border-indigo-400 text-white'
                    : 'bg-[#171A25] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Italic className="w-3.5 h-3.5" />
                <span>Italic</span>
              </button>
            </div>

            {/* Text Case: Normal / UPPERCASE / lowercase */}
            <div>
              <span className="block text-slate-400 text-[11px] mb-1.5">Letter Case</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Normal', glyph: 'Aa' },
                    { id: 'uppercase', label: 'UPPER', glyph: 'AA' },
                    { id: 'lowercase', label: 'lower', glyph: 'aa' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      update({
                        textTransform: item.id as CaptionTextTransform,
                        uppercase: item.id === 'uppercase',
                      })
                    }
                    className={`min-h-[38px] py-1.5 px-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                      textTransform === item.id
                        ? 'bg-indigo-500/20 border-indigo-400 text-white'
                        : 'bg-[#171A25] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {item.glyph}{' '}
                    <span className="font-normal text-[10px] opacity-80">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300">Font Size</label>
                  <span className="font-mono tabular-nums text-slate-400">{style.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={96}
                  value={style.fontSize}
                  onChange={(e) => update({ fontSize: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300">Letter Spacing</label>
                  <span className="font-mono tabular-nums text-slate-400">
                    {style.letterSpacing.toFixed(1)}px
                  </span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={10}
                  step={0.2}
                  value={style.letterSpacing}
                  onChange={(e) => update({ letterSpacing: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300">Word Spacing</label>
                  <span className="font-mono tabular-nums text-slate-400">
                    {wordSpacing > 0 ? `+${wordSpacing}` : wordSpacing}px
                  </span>
                </div>
                <input
                  type="range"
                  min={-4}
                  max={24}
                  step={1}
                  value={wordSpacing}
                  onChange={(e) => update({ wordSpacing: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300">Line Spacing</label>
                  <span className="font-mono tabular-nums text-slate-400">
                    {style.lineHeight.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.95}
                  max={2.0}
                  step={0.05}
                  value={style.lineHeight}
                  onChange={(e) => update({ lineHeight: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          </section>

          {/* 2. Animation & Word-Level Sync */}
          <section className="space-y-3 border-t border-white/[0.06] pt-4">
            <label className="block text-slate-300 font-medium">Animation &amp; Timing</label>
            <select
              aria-label="Caption animation mode"
              value={style.animationMode === 'pop' ? 'pop-in' : style.animationMode}
              onChange={(e) => update({ animationMode: e.target.value as CaptionAnimationMode })}
              className="w-full rounded-lg bg-[#171A25] border border-white/10 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none"
            >
              {CAPTION_ANIMATION_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            {hasCaptions && selectedAnimMeta?.usesWordTiming && !hasWordTimestamps && (
              <p className="text-[11px] leading-relaxed text-amber-200/85 bg-amber-500/10 border border-amber-400/20 rounded-lg px-2.5 py-2">
                Current captions use sentence-level timestamps (such as imported SRT/VTT). Animations
                apply cleanly to full segments; run local AI transcription to unlock exact
                word-level highlighting.
              </p>
            )}

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Animation Speed</label>
                <span className="font-mono tabular-nums text-slate-400">
                  {animationSpeed.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.1}
                value={animationSpeed}
                onChange={(e) => update({ animationSpeed: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Words Per Line</label>
                <span className="font-mono tabular-nums text-slate-400">
                  {style.maxWordsPerLine}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={style.maxWordsPerLine}
                onChange={(e) => update({ maxWordsPerLine: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
          </section>

          {/* 3. Colors, Outline, Background & Shadow */}
          <section className="space-y-3 border-t border-white/[0.06] pt-4">
            <label className="block text-slate-300 font-medium">
              Colors, Outline &amp; Shadow
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between gap-2 min-h-[40px] p-2 rounded-lg bg-[#171A25] border border-white/10 cursor-pointer">
                <span className="text-slate-300">Text</span>
                <input
                  type="color"
                  value={style.textColor}
                  onChange={(e) =>
                    update({
                      textColor: e.target.value,
                      gradientEnabled: false,
                      colorEffect: 'solid',
                      outlineOnly: false,
                    })
                  }
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 min-h-[40px] p-2 rounded-lg bg-[#171A25] border border-white/10 cursor-pointer">
                <span className="text-slate-300">Highlight</span>
                <input
                  type="color"
                  value={style.highlightColor}
                  onChange={(e) => update({ highlightColor: e.target.value })}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 min-h-[40px] p-2 rounded-lg bg-[#171A25] border border-white/10 cursor-pointer">
                <span className="text-slate-300">Outline</span>
                <input
                  type="color"
                  value={style.outlineColor}
                  onChange={(e) => update({ outlineColor: e.target.value })}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 min-h-[40px] p-2 rounded-lg bg-[#171A25] border border-white/10 cursor-pointer">
                <span className="text-slate-300">Shadow</span>
                <input
                  type="color"
                  value={style.shadowColor.startsWith('#') ? style.shadowColor : '#000000'}
                  onChange={(e) => update({ shadowColor: e.target.value })}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="col-span-2 flex items-center justify-between gap-2 min-h-[40px] p-2 rounded-lg bg-[#171A25] border border-white/10 cursor-pointer">
                <span className="text-slate-300">Background Box</span>
                <input
                  type="color"
                  value={style.backgroundColor}
                  onChange={(e) =>
                    update({
                      backgroundColor: e.target.value,
                      backgroundOpacity:
                        style.backgroundOpacity === 0 ? 0.72 : style.backgroundOpacity,
                    })
                  }
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            {style.animationMode === 'highlight-box' && (
              <label className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#171A25] border border-white/10 cursor-pointer">
                <span className="text-slate-300">Active Word Box Color</span>
                <input
                  type="color"
                  value={
                    style.highlightBgColor && style.highlightBgColor !== 'transparent'
                      ? style.highlightBgColor
                      : '#6366F1'
                  }
                  onChange={(e) => update({ highlightBgColor: e.target.value })}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>
            )}

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Background Opacity</label>
                <span className="font-mono tabular-nums text-slate-400">
                  {Math.round(style.backgroundOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={style.backgroundOpacity}
                onChange={(e) => update({ backgroundOpacity: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Text Outline Width</label>
                <span className="font-mono tabular-nums text-slate-400">{style.outlineWidth}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={style.outlineWidth}
                onChange={(e) => update({ outlineWidth: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Shadow Blur</label>
                <span className="font-mono tabular-nums text-slate-400">{style.shadowBlur}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                value={style.shadowBlur}
                onChange={(e) => update({ shadowBlur: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300">Shadow X</label>
                  <span className="font-mono tabular-nums text-slate-400">{shadowOffsetX}px</span>
                </div>
                <input
                  type="range"
                  min={-16}
                  max={16}
                  value={shadowOffsetX}
                  onChange={(e) => update({ shadowOffsetX: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300">Shadow Y</label>
                  <span className="font-mono tabular-nums text-slate-400">
                    {style.shadowOffsetY}px
                  </span>
                </div>
                <input
                  type="range"
                  min={-16}
                  max={16}
                  value={style.shadowOffsetY}
                  onChange={(e) => update({ shadowOffsetY: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">3D Shadow Depth</label>
                <span className="font-mono tabular-nums text-slate-400">{shadow3dDepth}</span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={1}
                value={shadow3dDepth}
                onChange={(e) => update({ shadow3dDepth: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Neon Glow</label>
                <span className="font-mono tabular-nums text-slate-400">
                  {style.glowIntensity}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={36}
                value={style.glowIntensity}
                onChange={(e) =>
                  update({
                    glowIntensity: Number(e.target.value),
                    glowColor: style.glowColor || style.highlightColor,
                  })
                }
                className="w-full accent-indigo-500"
              />
            </div>
          </section>

          {/* 4. Placement & Alignment */}
          <section className="space-y-3 border-t border-white/[0.06] pt-4 pb-4">
            <div className="flex items-center justify-between">
              <label className="text-slate-300 font-medium">Caption Position</label>
              <button
                type="button"
                onClick={() =>
                  update({
                    horizontalOffset: 50,
                    verticalOffset: 82,
                    position: 'bottom',
                    alignment: 'center',
                  })
                }
                className="text-[11px] text-indigo-300 hover:text-indigo-200"
              >
                Center
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Drag directly on the video canvas or adjust sliders below to position captions inside
              the safe area.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'left', icon: AlignLeft, label: 'Left' },
                  { id: 'center', icon: AlignCenter, label: 'Center' },
                  { id: 'right', icon: AlignRight, label: 'Right' },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ alignment: id, horizontalOffset: 50 })}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border transition-colors ${
                    style.alignment === id
                      ? 'bg-indigo-500/20 border-indigo-400 text-white'
                      : 'bg-[#171A25] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'top', label: 'Top', offset: 18 },
                  { id: 'middle', label: 'Middle', offset: 52 },
                  { id: 'bottom', label: 'Bottom', offset: 82 },
                ] as const
              ).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => update({ position: pos.id, verticalOffset: pos.offset })}
                  className={`py-1.5 rounded-lg border transition-colors ${
                    style.position === pos.id
                      ? 'bg-indigo-500/20 border-indigo-400 text-white'
                      : 'bg-[#171A25] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Vertical Position</label>
                <span className="font-mono tabular-nums text-slate-400">
                  {Math.round(style.verticalOffset)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                value={Math.round(style.verticalOffset)}
                onChange={(e) => update({ verticalOffset: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-slate-300">Horizontal Position</label>
                <span className="font-mono tabular-nums text-slate-400">
                  {Math.round(horizontalOffset)}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={85}
                value={Math.round(horizontalOffset)}
                onChange={(e) => update({ horizontalOffset: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
