import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { BUILTIN_FONT_LIBRARY, FONT_CATEGORIES } from '../../data/fonts';
import {
  CaptionStyle,
  CustomFontRecord,
  FontCategory,
  FontLibraryItem,
} from '../../types/caption';
import {
  applyTextCase,
  customFontsToLibraryItems,
  ensureFontLoaded,
  FontAvailabilityStatus,
  formatFontFileSize,
  loadFontPreferences,
  quoteFontFamily,
  recordRecentFont,
  removeCustomFont,
  removeFontFromPreferences,
  toggleFavoriteFont,
  uploadCustomFontFile,
} from '../../lib/fontManager';

type FontFilterTab = 'All' | 'Custom' | 'Favorites' | 'Recent' | FontCategory;

export interface FontLibraryPanelProps {
  selectedFontFamily: string;
  captionStyle: CaptionStyle;
  previewSampleText?: string;
  customFonts: CustomFontRecord[];
  availabilityMap: Record<string, FontAvailabilityStatus>;
  isProbingFonts: boolean;
  isCurrentFontMissing: boolean;
  onSelectFont: (family: string) => void;
  onCustomFontsChange: (records: CustomFontRecord[], addedFamily?: string, removedFamily?: string) => void;
  onRetryFontAvailability: (family?: string) => void;
  /** Optional close callback when rendered inside the mobile bottom sheet / side drawer */
  onClose?: () => void;
}

const DEFAULT_PREVIEW_SAMPLE = 'Make Every Video Speak';

export const FontLibraryPanel: React.FC<FontLibraryPanelProps> = ({
  selectedFontFamily,
  captionStyle,
  previewSampleText,
  customFonts,
  availabilityMap,
  isProbingFonts,
  isCurrentFontMissing,
  onSelectFont,
  onCustomFontsChange,
  onRetryFontAvailability,
  onClose,
}) => {
  const [activeFilter, setActiveFilter] = useState<FontFilterTab>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [prefs, setPrefs] = useState(() => loadFontPreferences());
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [retryingFamily, setRetryingFamily] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sampleText = useMemo(() => {
    const raw = (previewSampleText || '').trim();
    const text = raw.length > 0 ? (raw.length > 44 ? `${raw.slice(0, 44).trim()}…` : raw) : DEFAULT_PREVIEW_SAMPLE;
    return applyTextCase(text, captionStyle);
  }, [previewSampleText, captionStyle]);

  const customItems = useMemo(() => customFontsToLibraryItems(customFonts), [customFonts]);

  const allItems = useMemo<FontLibraryItem[]>(
    () => [...customItems, ...BUILTIN_FONT_LIBRARY],
    [customItems]
  );

  const getItemStatus = useCallback(
    (item: FontLibraryItem): FontAvailabilityStatus => {
      if (item.source === 'custom') return 'loaded';
      return availabilityMap[item.family] ?? (isProbingFonts ? 'loading' : 'unavailable');
    },
    [availabilityMap, isProbingFonts]
  );

  const loadedBuiltinCount = useMemo(
    () => BUILTIN_FONT_LIBRARY.filter((f) => availabilityMap[f.family] === 'loaded').length,
    [availabilityMap]
  );

  const unavailableCount = useMemo(
    () => BUILTIN_FONT_LIBRARY.filter((f) => availabilityMap[f.family] === 'unavailable').length,
    [availabilityMap]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list: FontLibraryItem[];
    if (activeFilter === 'Custom') {
      list = customItems;
    } else if (activeFilter === 'Favorites') {
      const favSet = new Set(prefs.favorites.map((f) => f.toLowerCase()));
      list = allItems.filter((item) => favSet.has(item.family.toLowerCase()));
    } else if (activeFilter === 'Recent') {
      list = prefs.recent
        .map((fam) => allItems.find((item) => item.family.toLowerCase() === fam.toLowerCase()))
        .filter((item): item is FontLibraryItem => Boolean(item));
    } else if (activeFilter === 'All') {
      list = allItems;
    } else {
      list = BUILTIN_FONT_LIBRARY.filter((item) => item.category === activeFilter);
    }

    if (!q) return list;

    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.family.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.format && item.format.toLowerCase().includes(q)) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [activeFilter, searchQuery, customItems, allItems, prefs.favorites, prefs.recent]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setUploadError(null);
      setUploadSuccess(null);
      setStorageNotice(null);
      setIsUploading(true);

      const errors: string[] = [];
      const warnings: string[] = [];
      let latestCustomList = [...customFonts];
      let lastAddedFamily: string | undefined;

      for (const file of files) {
        try {
          const result = await uploadCustomFontFile(file);
          latestCustomList = [
            result.record,
            ...latestCustomList.filter((r) => r.id !== result.record.id),
          ];
          lastAddedFamily = result.record.family;
          if (result.storageWarning) {
            warnings.push(result.storageWarning);
          }
        } catch (err) {
          errors.push(
            err instanceof Error ? err.message : `Failed to load font "${file.name}".`
          );
        }
      }

      setIsUploading(false);

      if (lastAddedFamily) {
        setPrefs(recordRecentFont(lastAddedFamily));
        onCustomFontsChange(latestCustomList, lastAddedFamily, undefined);
        setUploadSuccess(
          files.length === 1
            ? `Loaded "${lastAddedFamily}" locally and applied to captions.`
            : `Loaded custom fonts locally. Active font set to "${lastAddedFamily}".`
        );
      }

      if (warnings.length > 0) {
        setStorageNotice(warnings[0]);
      }

      if (errors.length > 0) {
        setUploadError(errors.join(' '));
      }
    },
    [customFonts, onCustomFontsChange]
  );

  const handleRemoveCustomFont = useCallback(
    async (e: React.MouseEvent, record: CustomFontRecord) => {
      e.stopPropagation();
      setUploadError(null);
      setUploadSuccess(null);
      const nextRecords = await removeCustomFont(record.id);
      setPrefs(removeFontFromPreferences(record.family));
      onCustomFontsChange(nextRecords, undefined, record.family);
    },
    [onCustomFontsChange]
  );

  const handleSelectItem = useCallback(
    (item: FontLibraryItem) => {
      const status = getItemStatus(item);
      if (status !== 'loaded') return;
      setPrefs(recordRecentFont(item.family));
      onSelectFont(item.family);
    },
    [getItemStatus, onSelectFont]
  );

  const handleToggleFav = useCallback((e: React.MouseEvent, family: string) => {
    e.stopPropagation();
    setPrefs(toggleFavoriteFont(family));
  }, []);

  const handleRetryOne = useCallback(
    async (e: React.MouseEvent, family: string) => {
      e.stopPropagation();
      setRetryingFamily(family);
      await ensureFontLoaded(family, 700, false, 3000);
      onRetryFontAvailability(family);
      setRetryingFamily(null);
    },
    [onRetryFontAvailability]
  );

  const filterTabs: Array<{ id: FontFilterTab; label: string }> = useMemo(
    () => [
      { id: 'All', label: `All (${customItems.length + loadedBuiltinCount})` },
      { id: 'Custom', label: `Custom${customItems.length > 0 ? ` (${customItems.length})` : ''}` },
      {
        id: 'Favorites',
        label: `Favorites${prefs.favorites.length > 0 ? ` (${prefs.favorites.length})` : ''}`,
      },
      { id: 'Recent', label: 'Recent' },
      ...FONT_CATEGORIES.map((cat) => ({ id: cat as FontFilterTab, label: cat })),
    ],
    [customItems.length, loadedBuiltinCount, prefs.favorites.length]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#11131B] text-slate-200">
      {/* Top Controls: Custom Font Upload + Search + Filter Bar */}
      <div className="p-3 pb-2.5 space-y-2.5 border-b border-white/[0.06] shrink-0">
        {onClose && (
          <div className="flex items-center justify-between gap-2 pb-1">
            <div>
              <h3 className="text-sm font-semibold text-white">Font Library</h3>
              <p className="text-[11px] text-slate-400">
                Browse loaded fonts or upload .TTF, .OTF, .WOFF, .WOFF2 locally
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close font library"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-slate-200 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Missing active font graceful notice */}
        {isCurrentFontMissing && (
          <div
            role="status"
            className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-medium text-amber-100">
                Font &ldquo;{selectedFontFamily}&rdquo; is unavailable
              </p>
              <p className="text-amber-200/80 mt-0.5">
                Captions are safely rendered with a loaded fallback. Choose a loaded font below or
                re-upload the font file locally.
              </p>
            </div>
          </div>
        )}

        {/* Local Custom Font Upload Dropzone (.TTF, .OTF, .WOFF, .WOFF2) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            if (e.dataTransfer.files?.length) {
              void handleFilesSelected(e.dataTransfer.files);
            }
          }}
          className={`rounded-xl border border-dashed p-2.5 transition-colors ${
            isDraggingFile
              ? 'border-indigo-400 bg-indigo-500/15'
              : 'border-white/[0.14] bg-[#0B0C10] hover:border-indigo-400/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
            aria-label="Upload custom font files"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleFilesSelected(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">Upload Custom Font</p>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                TTF · OTF · WOFF · WOFF2 · Loaded locally on device
              </p>
            </div>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {isUploading ? 'Loading…' : 'Upload'}
            </button>
          </div>
        </div>

        {/* Upload Validation Error / Success / Storage Notices */}
        {uploadError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-rose-500/12 border border-rose-400/30 text-[11px] text-rose-200 leading-relaxed"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              aria-label="Dismiss font error"
              className="text-rose-300 hover:text-white p-0.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {storageNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 leading-relaxed"
          >
            <div className="flex items-start gap-2 min-w-0">
              <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{storageNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setStorageNotice(null)}
              aria-label="Dismiss storage warning"
              className="text-amber-300 hover:text-white p-0.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {uploadSuccess && !uploadError && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-400/25 text-[11px] text-emerald-200"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{uploadSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setUploadSuccess(null)}
              aria-label="Dismiss notice"
              className="text-emerald-300 hover:text-white p-0.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search Fonts Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search fonts by name or category..."
            aria-label="Search fonts"
            className="w-full min-h-[40px] pl-9 pr-9 py-2 rounded-lg bg-[#0B0C10] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear font search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category & Collection Filter Bar (touch-scrollable, >= 36px/40px targets) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 -mx-0.5 px-0.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`inline-flex items-center gap-1 min-h-[34px] sm:min-h-[32px] px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeFilter === tab.id
                  ? 'bg-white/14 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]'
              }`}
            >
              {tab.id === 'Favorites' && <Star className="w-3 h-3" />}
              {tab.id === 'Recent' && <Clock className="w-3 h-3" />}
              {tab.id === 'Custom' && <Upload className="w-3 h-3" />}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Font & Offline Retry Status Row */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="truncate">
            Active:{' '}
            <strong className="text-slate-100">{selectedFontFamily}</strong>
          </span>
          {unavailableCount > 0 && !isProbingFonts && (
            <button
              type="button"
              onClick={() => onRetryFontAvailability()}
              className="inline-flex items-center gap-1 text-indigo-300 hover:text-indigo-200 font-medium whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              Retry {unavailableCount} offline
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Font List with Live Previews */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filteredItems.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2.5">
            <Type className="w-6 h-6 text-slate-600 mx-auto" />
            <p className="text-xs font-medium text-slate-300">
              {activeFilter === 'Custom'
                ? 'No custom fonts uploaded yet'
                : activeFilter === 'Favorites'
                ? 'No favorite fonts saved yet'
                : activeFilter === 'Recent'
                ? 'No recently used fonts yet'
                : 'No fonts match your search'}
            </p>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-relaxed">
              {activeFilter === 'Custom'
                ? 'Upload your own .TTF, .OTF, .WOFF, or .WOFF2 font files above. They load locally in your browser and never leave your device.'
                : activeFilter === 'Favorites'
                ? 'Tap the star button on any font to pin it here for quick access across projects.'
                : activeFilter === 'Recent'
                ? 'Select any font from the library to build your recent font history.'
                : 'Try another search term or switch back to All fonts.'}
            </p>
            {activeFilter === 'Custom' ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Font File
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('All');
                  setSearchQuery('');
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white transition-colors"
              >
                Show All Fonts
              </button>
            )}
          </div>
        ) : (
          filteredItems.map((item) => {
            const status = getItemStatus(item);
            const isSelectable = status === 'loaded';
            const isSelected =
              selectedFontFamily.trim().toLowerCase() === item.family.toLowerCase();
            const isFav = prefs.favorites.some(
              (f) => f.toLowerCase() === item.family.toLowerCase()
            );
            const customRec =
              item.source === 'custom'
                ? customFonts.find((c) => c.id === item.id)
                : undefined;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={isSelectable ? 0 : -1}
                aria-disabled={!isSelectable}
                onClick={() => {
                  if (isSelectable) handleSelectItem(item);
                }}
                onKeyDown={(e) => {
                  if (isSelectable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleSelectItem(item);
                  }
                }}
                className={`group rounded-xl p-3 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  !isSelectable
                    ? 'border-white/[0.05] bg-[#13151E]/60 opacity-60 cursor-not-allowed'
                    : isSelected
                    ? 'border-indigo-400 bg-indigo-500/14 cursor-pointer'
                    : 'border-white/[0.08] bg-[#161924] hover:border-white/[0.22] cursor-pointer'
                }`}
              >
                {/* Live Font Sample Preview */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p
                      style={{
                        fontFamily: isSelectable
                          ? `${quoteFontFamily(item.family)}, ${item.fallbackStack}`
                          : undefined,
                        fontWeight: item.previewWeight,
                        fontStyle: captionStyle.italic ? 'italic' : 'normal',
                      }}
                      className="text-[17px] leading-snug text-white truncate"
                    >
                      {sampleText}
                    </p>

                    {/* Clean unboxed typographic metadata (zero pills) */}
                    <div className="mt-1.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                      {isSelected && (
                        <Check
                          className="w-3.5 h-3.5 text-indigo-400 shrink-0"
                          aria-label="Selected font"
                        />
                      )}
                      <span className="font-medium text-slate-200 truncate">
                        {item.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      {item.source === 'custom' ? (
                        <>
                          <span className="text-indigo-300">Custom</span>
                          {item.format && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono uppercase">{item.format}</span>
                            </>
                          )}
                          {typeof item.sizeBytes === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatFontFileSize(item.sizeBytes)}
                              </span>
                            </>
                          )}
                          {item.persisted === false && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-300">Session only</span>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <span>{item.category}</span>
                          {status === 'loading' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Loading
                              </span>
                            </>
                          )}
                          {status === 'unavailable' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-300">Unavailable offline</span>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Touch-friendly Actions: Retry (if unavailable), Favorite Star, Remove (if custom) */}
                  <div className="flex items-center gap-1 shrink-0">
                    {status === 'unavailable' && item.source === 'library' && (
                      <button
                        type="button"
                        onClick={(e) => void handleRetryOne(e, item.family)}
                        aria-label={`Retry loading ${item.label}`}
                        className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] px-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[11px] text-indigo-200 transition-colors"
                      >
                        {retryingFamily === item.family ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    {isSelectable && (
                      <button
                        type="button"
                        onClick={(e) => handleToggleFav(e, item.family)}
                        aria-label={
                          isFav
                            ? `Remove ${item.label} from favorites`
                            : `Add ${item.label} to favorites`
                        }
                        className={`inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg transition-colors ${
                          isFav
                            ? 'text-amber-400 hover:bg-amber-400/10'
                            : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.06]'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    )}

                    {customRec && (
                      <button
                        type="button"
                        onClick={(e) => void handleRemoveCustomFont(e, customRec)}
                        aria-label={`Delete uploaded font ${customRec.family}`}
                        title="Remove uploaded font"
                        className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/12 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

interface FontLibrarySheetProps extends FontLibraryPanelProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Responsive Mobile Bottom Sheet (Android/iOS) & Desktop Side Panel overlay for browsing
 * and uploading fonts without losing sight of the live video preview.
 */
export const FontLibrarySheet: React.FC<FontLibrarySheetProps> = ({
  open,
  onClose,
  ...panelProps
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Font Library"
      className="fixed inset-0 z-50 flex items-end lg:items-stretch lg:justify-end bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full lg:w-[400px] xl:w-[420px] h-[86dvh] lg:h-[100dvh] bg-[#11131B] border-t lg:border-t-0 lg:border-l border-white/[0.12] rounded-t-2xl lg:rounded-none shadow-2xl flex flex-col overflow-hidden pb-safe cf-sheet-enter lg:animate-none"
      >
        {/* Mobile bottom-sheet grab handle */}
        <div className="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <FontLibraryPanel
          {...panelProps}
          onClose={onClose}
          onSelectFont={(family) => {
            panelProps.onSelectFont(family);
          }}
        />
      </div>
    </div>
  );
};
