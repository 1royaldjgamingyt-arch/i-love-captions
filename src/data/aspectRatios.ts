import { ExportAspectRatio, ExportResolution } from '../types/caption';

export interface AspectRatioOption {
  id: ExportAspectRatio;
  label: string;
  platform: string;
  shortDesc: string;
  ratioW: number;
  ratioH: number;
  category: 'Vertical' | 'Landscape' | 'Square & Portrait' | 'Custom';
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  {
    id: '9:16',
    label: '9:16',
    platform: 'Reels, TikTok, Shorts',
    shortDesc: 'Instagram Reels, TikTok, YouTube Shorts',
    ratioW: 9,
    ratioH: 16,
    category: 'Vertical',
  },
  {
    id: '16:9',
    label: '16:9',
    platform: 'YouTube Landscape',
    shortDesc: 'YouTube Landscape & Widescreen HD',
    ratioW: 16,
    ratioH: 9,
    category: 'Landscape',
  },
  {
    id: '1:1',
    label: '1:1',
    platform: 'Instagram Square',
    shortDesc: 'Instagram Square & Social Feeds',
    ratioW: 1,
    ratioH: 1,
    category: 'Square & Portrait',
  },
  {
    id: '4:5',
    label: '4:5',
    platform: 'Instagram Portrait',
    shortDesc: 'Instagram Portrait Feed Post',
    ratioW: 4,
    ratioH: 5,
    category: 'Square & Portrait',
  },
  {
    id: '5:4',
    label: '5:4',
    platform: 'Social Media',
    shortDesc: 'Social Media Landscape Card',
    ratioW: 5,
    ratioH: 4,
    category: 'Square & Portrait',
  },
  {
    id: '4:3',
    label: '4:3',
    platform: 'Standard Video',
    shortDesc: 'Standard Classic Video Format',
    ratioW: 4,
    ratioH: 3,
    category: 'Landscape',
  },
  {
    id: '3:4',
    label: '3:4',
    platform: 'Portrait Video',
    shortDesc: 'Portrait Video & Mobile Editorial',
    ratioW: 3,
    ratioH: 4,
    category: 'Vertical',
  },
  {
    id: '3:2',
    label: '3:2',
    platform: 'Landscape Video',
    shortDesc: 'DSLR Landscape Video Format',
    ratioW: 3,
    ratioH: 2,
    category: 'Landscape',
  },
  {
    id: '2:3',
    label: '2:3',
    platform: 'Pinterest',
    shortDesc: 'Pinterest Video Pin & Vertical',
    ratioW: 2,
    ratioH: 3,
    category: 'Vertical',
  },
  {
    id: '21:9',
    label: '21:9',
    platform: 'Cinematic',
    shortDesc: 'Cinematic Anamorphic Ultrawide',
    ratioW: 21,
    ratioH: 9,
    category: 'Landscape',
  },
  {
    id: '9:21',
    label: '9:21',
    platform: 'Ultra Vertical',
    shortDesc: 'Ultra Vertical Full-Screen Mobile',
    ratioW: 9,
    ratioH: 21,
    category: 'Vertical',
  },
  {
    id: 'custom',
    label: 'Custom',
    platform: 'Custom W × H',
    shortDesc: 'Define your own width and height',
    ratioW: 16,
    ratioH: 9,
    category: 'Custom',
  },
];

export const BACKGROUND_COLOR_SWATCHES = [
  { hex: '#000000', label: 'Pure Black' },
  { hex: '#0B0C10', label: 'Studio Charcoal' },
  { hex: '#141722', label: 'Midnight Slate' },
  { hex: '#1E1B4B', label: 'Deep Indigo' },
  { hex: '#1F2937', label: 'Graphite' },
  { hex: '#F8FAFC', label: 'Clean White' },
];

export function getAspectRatioOption(id: ExportAspectRatio): AspectRatioOption | null {
  return ASPECT_RATIO_OPTIONS.find((opt) => opt.id === id) ?? null;
}

export function clampEvenDimension(value: number, min = 240, max = 3840): number {
  const safe = Math.min(max, Math.max(min, Math.round(isFinite(value) ? value : 1080)));
  return Math.max(2, safe - (safe % 2));
}

export function resolveAspectRatioValue(
  aspectRatio: ExportAspectRatio,
  sourceWidth: number,
  sourceHeight: number,
  customWidth = 1080,
  customHeight = 1920
): number {
  const safeSrcW = Math.max(2, sourceWidth || 1280);
  const safeSrcH = Math.max(2, sourceHeight || 720);

  if (aspectRatio === 'original') {
    return safeSrcW / safeSrcH;
  }
  if (aspectRatio === 'custom') {
    const cw = clampEvenDimension(customWidth);
    const ch = clampEvenDimension(customHeight);
    return cw / ch;
  }

  const found = getAspectRatioOption(aspectRatio);
  if (found) {
    return found.ratioW / found.ratioH;
  }
  return safeSrcW / safeSrcH;
}

/**
 * Computes exact, encoder-safe even output pixel dimensions for any aspect ratio + resolution
 * across 480p, 720p, 1080p, 1440p (2K), 2160p (4K), Original, and Custom W×H.
 * Preserves aspect ratio accurately without stretching and enforces even pixel dimensions for H.264/VP9.
 */
export function computeTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  resolution: ExportResolution,
  aspectRatio: ExportAspectRatio,
  customWidth = 1080,
  customHeight = 1920
): { width: number; height: number } {
  const MAX_LONG_EDGE = 3840;

  const shortSideForTier = (res: ExportResolution, fallbackShort: number): number => {
    switch (res) {
      case '480p':
        return 480;
      case '720p':
        return 720;
      case '1080p':
        return 1080;
      case '1440p':
        return 1440;
      case '2160p':
        return 2160;
      case 'original':
      default:
        return Math.min(2160, Math.max(240, fallbackShort));
    }
  };

  if (aspectRatio === 'custom') {
    const baseW = clampEvenDimension(customWidth, 240, MAX_LONG_EDGE);
    const baseH = clampEvenDimension(customHeight, 240, MAX_LONG_EDGE);
    if (resolution === 'original') {
      return { width: baseW, height: baseH };
    }
    const targetShort = shortSideForTier(resolution, Math.min(baseW, baseH));
    const currentShort = Math.max(2, Math.min(baseW, baseH));
    const scale = targetShort / currentShort;
    let w = Math.round(baseW * scale);
    let h = Math.round(baseH * scale);
    const maxDim = Math.max(w, h);
    if (maxDim > MAX_LONG_EDGE) {
      const down = MAX_LONG_EDGE / maxDim;
      w = Math.round(w * down);
      h = Math.round(h * down);
    }
    return {
      width: clampEvenDimension(w, 240, MAX_LONG_EDGE),
      height: clampEvenDimension(h, 240, MAX_LONG_EDGE),
    };
  }

  const safeSrcW = Math.max(2, sourceWidth || 1280);
  const safeSrcH = Math.max(2, sourceHeight || 720);
  const targetRatio = resolveAspectRatioValue(aspectRatio, safeSrcW, safeSrcH, customWidth, customHeight);
  const shortSide = shortSideForTier(resolution, Math.min(safeSrcW, safeSrcH));

  let width: number;
  let height: number;
  if (targetRatio >= 1) {
    height = shortSide;
    width = Math.round(height * targetRatio);
  } else {
    width = shortSide;
    height = Math.round(width / targetRatio);
  }

  // Cap extreme ultrawide / ultra-vertical long edge (e.g. 9:21 or 21:9 at 4K) at 3840px (H.264 L5.2 safe)
  const currentLong = Math.max(width, height);
  if (currentLong > MAX_LONG_EDGE) {
    const down = MAX_LONG_EDGE / currentLong;
    width = Math.round(width * down);
    height = Math.round(height * down);
  }

  return {
    width: clampEvenDimension(width, 240, MAX_LONG_EDGE),
    height: clampEvenDimension(height, 240, MAX_LONG_EDGE),
  };
}
