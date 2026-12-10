import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clock,
  Pause,
  Play,
  Search,
  Star,
  X,
} from 'lucide-react';
import { Layout, Breadcrumbs } from '../components/Layout';
import { LivePresetPreview } from '../components/LivePresetPreview';
import { StylePreviewThumbnail } from '../components/StylePreviewThumbnail';
import {
  CAPTION_PRESETS,
  CAPTION_PRESET_CATEGORIES,
  getAnimationLabel,
  getPresetById,
} from '../data/presets';
import {
  loadFavoriteStyleIds,
  loadRecentStyleIds,
  recordRecentStyleId,
  toggleFavoriteStyleId,
} from '../lib/stylePreferences';
import { CaptionPresetCategory } from '../types/caption';
import { usePageSEO } from '../lib/seo';

import heroImg16x9 from '../assets/images/hero_creator_studio_1796818285531.jpg';
import heroImg9x16 from '../assets/images/preview_vertical_reel_1796818286262.jpg';
import gamingImg from '../assets/images/preview_gaming_desk_1796818286641.jpg';

const HERO_IMG_16_9 = heroImg16x9;
const HERO_IMG_9_16 = heroImg9x16;
const GAMING_IMG = gamingImg;

type GalleryCollection = 'All' | 'Favorites' | 'Recent' | CaptionPresetCategory;
type PreviewAspect = '16:9' | '9:16' | '1:1' | '4:5';

export const CaptionStylesPage: React.FC = () => {
  usePageSEO({
    title: '35+ Animated Video Caption Styles | I Love Captions',
    description:
      'Explore 35+ free animated video caption styles across Viral, Podcast, Gaming, Premium, and Creative collections. Preview live animations and export free.',
    path: '/caption-styles',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Caption Styles', path: '/caption-styles' },
    ],
  });

  const [collection, setCollection] = useState<GalleryCollection>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('viral-yellow-pop');
  const [aspect, setAspect] = useState<PreviewAspect>('16:9');
  const [customText, setCustomText] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteStyleIds());
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentStyleIds());

  const selectedPreset = useMemo(() => getPresetById(selectedPresetId), [selectedPresetId]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = CAPTION_PRESETS;
    if (collection === 'Favorites') {
      list = CAPTION_PRESETS.filter((p) => favoriteIds.includes(p.id));
    } else if (collection === 'Recent') {
      list = recentIds
        .map((id) => CAPTION_PRESETS.find((p) => p.id === id))
        .filter((p): p is (typeof CAPTION_PRESETS)[number] => Boolean(p));
    } else if (collection !== 'All') {
      list = CAPTION_PRESETS.filter((p) => p.category === collection);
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
  }, [collection, searchQuery, favoriteIds, recentIds]);

  const handleSelectStyle = (presetId: string) => {
    setSelectedPresetId(presetId);
    setRecentIds(recordRecentStyleId(presetId));
  };

  const handleToggleFavorite = (presetId: string) => {
    setFavoriteIds(toggleFavoriteStyleId(presetId));
  };

  const stageBackground =
    aspect === '9:16' || aspect === '4:5'
      ? HERO_IMG_9_16
      : selectedPreset.category === 'Gaming'
      ? GAMING_IMG
      : HERO_IMG_16_9;

  const isSelectedFav = favoriteIds.includes(selectedPreset.id);

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Caption Styles' }]} />

        <div className="max-w-3xl space-y-3 mb-8">
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            35+ Animated Video Caption Styles
          </h1>
          <p className="cf-text-lead text-slate-300">
            Preview Viral, Podcast, Gaming, Premium, and Creative subtitle styles live in your
            browser. Click any style to inspect its animation timing, save favorites, and open it
            directly in the I Love Captions video editor.
          </p>
        </div>

        {/* Interactive Live Video Preview Stage for the Selected Style */}
        <section
          aria-label="Live caption style preview stage"
          className="rounded-2xl bg-[#12141C] border border-white/[0.08] overflow-hidden mb-8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Live Canvas Video Stage */}
            <div className="lg:col-span-7 bg-[#090A0E] p-3.5 sm:p-6 flex items-center justify-center min-h-[240px] sm:min-h-[340px] border-b lg:border-b-0 lg:border-r border-white/[0.06] min-w-0">
              <div
                className={`rounded-xl overflow-hidden border border-white/[0.1] bg-black shadow-2xl transition-all max-w-full ${
                  aspect === '9:16'
                    ? 'w-[184px] sm:w-[216px] aspect-[9/16]'
                    : aspect === '4:5'
                    ? 'w-[224px] sm:w-[272px] aspect-[4/5]'
                    : aspect === '1:1'
                    ? 'w-[244px] sm:w-[310px] aspect-square'
                    : 'w-full max-w-[600px] aspect-video'
                }`}
              >
                <LivePresetPreview
                  preset={selectedPreset}
                  backgroundImage={stageBackground}
                  aspect={aspect}
                  customSampleText={customText.trim() || undefined}
                  animate={isPlaying}
                />
              </div>
            </div>

            {/* Selected Style Details & Stage Controls */}
            <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-indigo-300">
                      {selectedPreset.category} Collection
                    </p>
                    <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                      {selectedPreset.name}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(selectedPreset.id)}
                    aria-label={
                      isSelectedFav
                        ? `Remove ${selectedPreset.name} from favorites`
                        : `Save ${selectedPreset.name} to favorites`
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      isSelectedFav
                        ? 'bg-amber-400/12 border-amber-400/40 text-amber-300'
                        : 'bg-white/[0.04] border-white/[0.08] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${isSelectedFav ? 'fill-current' : ''}`} />
                    {isSelectedFav ? 'Saved' : 'Save'}
                  </button>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {selectedPreset.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 pt-1">
                  <span>Font: {selectedPreset.style.fontFamily}</span>
                  <span aria-hidden="true">·</span>
                  <span>Animation: {getAnimationLabel(selectedPreset.style.animationMode)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Weight {selectedPreset.style.fontWeight}
                  </span>
                </div>

                {/* Live Stage Controls */}
                <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                  <div>
                    <label
                      htmlFor="gallery-custom-text"
                      className="block text-xs text-slate-400 mb-1.5"
                    >
                      Test custom caption text
                    </label>
                    <input
                      id="gallery-custom-text"
                      type="text"
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder={selectedPreset.sampleLine}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C10] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0C10] border border-white/[0.08]">
                      {(['16:9', '9:16', '1:1', '4:5'] as PreviewAspect[]).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAspect(ratio)}
                          className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-colors ${
                            aspect === ratio
                              ? 'bg-white/14 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsPlaying((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 transition-colors whitespace-nowrap"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Play
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <Link
                to={`/video-caption-generator?preset=${selectedPreset.id}&ratio=${aspect}`}
                className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-lg shadow-indigo-500/20"
              >
                Use {selectedPreset.name} in Video Editor
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Search & Categorized Collection Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-[#12141C] border border-white/[0.08] mb-8">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: 'All', label: `All (${CAPTION_PRESETS.length})` },
                {
                  id: 'Favorites',
                  label: `Favorites${favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}`,
                },
                {
                  id: 'Recent',
                  label: `Recent${recentIds.length > 0 ? ` (${recentIds.length})` : ''}`,
                },
                ...CAPTION_PRESET_CATEGORIES.map((cat) => ({
                  id: cat,
                  label: `${cat} (${CAPTION_PRESETS.filter((p) => p.category === cat).length})`,
                })),
              ] as { id: GalleryCollection; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollection(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  collection === tab.id
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                {tab.id === 'Favorites' && <Star className="w-3.5 h-3.5" />}
                {tab.id === 'Recent' && <Clock className="w-3.5 h-3.5" />}
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search styles, animations, fonts..."
              aria-label="Search all caption styles"
              className="w-full pl-9 pr-9 py-2 rounded-lg bg-[#0B0C10] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Lazy-Observed Responsive Grid of 35+ Styles */}
        {filteredPresets.length === 0 ? (
          <div className="rounded-2xl bg-[#12141C] border border-white/[0.08] p-12 text-center space-y-3">
            <p className="text-base font-semibold text-white">
              {collection === 'Favorites'
                ? 'You have not saved any favorite styles yet'
                : collection === 'Recent'
                ? 'No recently viewed styles yet'
                : 'No caption styles match your search'}
            </p>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {collection === 'Favorites'
                ? 'Click the star icon on any style card to build your personal toolkit.'
                : collection === 'Recent'
                ? 'Click any style card to preview it live and add it to your recent list.'
                : 'Try searching for Viral, Gaming, Podcast, Glitch, Bounce, Neon, or Serif.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCollection('All');
                setSearchQuery('');
              }}
              className="mt-2 inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition-colors"
            >
              Browse All {CAPTION_PRESETS.length} Styles
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredPresets.map((preset) => {
              const isSelected = selectedPreset.id === preset.id;
              const isFav = favoriteIds.includes(preset.id);

              return (
                <div
                  key={preset.id}
                  className={`rounded-2xl overflow-hidden bg-[#12141C] border transition-all flex flex-col ${
                    isSelected
                      ? 'border-indigo-400 ring-1 ring-indigo-400/40'
                      : 'border-white/[0.08] hover:border-white/[0.2]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectStyle(preset.id)}
                    className="text-left focus-visible:outline-none"
                    aria-label={`Preview ${preset.name} style live`}
                  >
                    <StylePreviewThumbnail
                      preset={preset}
                      sampleText={customText.trim() || undefined}
                      className="rounded-none border-b border-white/[0.06]"
                    />
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectStyle(preset.id)}
                          className="text-left min-w-0 flex items-center gap-1.5"
                        >
                          {isSelected && (
                            <Check
                              className="w-3.5 h-3.5 text-indigo-400 shrink-0"
                              aria-label="Selected"
                            />
                          )}
                          <h3 className="font-display text-sm font-semibold text-white truncate">
                            {preset.name}
                          </h3>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(preset.id)}
                          aria-label={
                            isFav
                              ? `Remove ${preset.name} from favorites`
                              : `Save ${preset.name} to favorites`
                          }
                          className={`p-1 rounded-md transition-colors shrink-0 ${
                            isFav
                              ? 'text-amber-400 hover:bg-amber-400/10'
                              : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.06]'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-400">
                        {preset.category} · {getAnimationLabel(preset.style.animationMode)} ·{' '}
                        {preset.style.fontFamily}
                      </p>

                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                        {preset.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSelectStyle(preset.id)}
                        className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/40'
                            : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08]'
                        }`}
                      >
                        {isSelected ? 'Previewing' : 'Preview Live'}
                      </button>
                      <Link
                        to={`/video-caption-generator?preset=${preset.id}&ratio=${aspect}`}
                        className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition-colors whitespace-nowrap"
                      >
                        Use
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
};
