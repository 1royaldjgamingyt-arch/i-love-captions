import React, { useId } from 'react';
import { Loader2 } from 'lucide-react';

export type BrandLogoVariant = 'full' | 'compact' | 'icon';
export type BrandLogoTheme = 'dark' | 'light';
export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl';

export interface BrandHeartIconProps {
  className?: string;
  backdrop?: 'none' | 'dark-tile' | 'light-tile';
  animated?: boolean;
}

const HEART_MAIN_PATH =
  'M12 21.15C11.6 21.15 11.22 21.0 10.92 20.75C5.9 16.52 2.25 13.38 2.25 9.05C2.25 5.75 4.82 3.25 8.05 3.25C9.85 3.25 11.42 4.1 12 5.42C12.58 4.1 14.15 3.25 15.95 3.25C19.18 3.25 21.75 5.75 21.75 9.05C21.75 13.38 18.1 16.52 13.08 20.75C12.78 21.0 12.4 21.15 12 21.15Z';

const HEART_SHINE_PATH =
  'M8.05 4.45C5.55 4.45 3.55 6.42 3.55 8.95C3.55 10.22 4.02 11.35 4.78 12.38C4.74 10.0 5.98 7.38 8.92 6.32C9.85 5.98 10.72 6.08 11.38 6.52C10.78 5.25 9.48 4.45 8.05 4.45Z';

/**
 * Custom pink-to-violet gradient SVG heart emblem (never an emoji).
 * Shared across logo variations, badges, and branded loading screens.
 */
export const BrandHeartIcon: React.FC<BrandHeartIconProps> = ({
  className = 'w-5 h-5',
  backdrop = 'none',
  animated = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const heartGradId = `ilc-heart-${uid}`;
  const shineGradId = `ilc-shine-${uid}`;
  const tileBgId = `ilc-tile-bg-${uid}`;
  const tileStrokeId = `ilc-tile-stroke-${uid}`;

  if (backdrop !== 'none') {
    const isLight = backdrop === 'light-tile';
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${className} shrink-0 ${
          animated
            ? 'transition-transform duration-200 ease-out group-hover/brand:scale-105 group-hover/brand:drop-shadow-[0_0_12px_rgba(236,72,153,0.45)]'
            : ''
        }`}
      >
        <defs>
          <linearGradient id={tileBgId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#151828'} />
            <stop offset="100%" stopColor={isLight ? '#F5F3FF' : '#0B0C10'} />
          </linearGradient>
          <linearGradient id={tileStrokeId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF3B9A" stopOpacity={isLight ? 0.35 : 0.55} />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity={isLight ? 0.3 : 0.48} />
          </linearGradient>
          <linearGradient id={heartGradId} x1="2" y1="3" x2="22" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF3B9A" />
            <stop offset="48%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id={shineGradId} x1="5" y1="4" x2="14" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${tileBgId})`} />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          stroke={`url(#${tileStrokeId})`}
          strokeWidth="1.5"
        />
        <g transform="translate(8, 8.5) scale(2)">
          <path d={HEART_MAIN_PATH} fill={`url(#${heartGradId})`} />
          <path d={HEART_SHINE_PATH} fill={`url(#${shineGradId})`} />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 ${
        animated
          ? 'transition-transform duration-200 ease-out group-hover/brand:scale-110 group-hover/brand:drop-shadow-[0_0_8px_rgba(236,72,153,0.58)]'
          : ''
      }`}
    >
      <defs>
        <linearGradient id={heartGradId} x1="2" y1="3" x2="22" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF3B9A" />
          <stop offset="48%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={shineGradId} x1="5" y1="4" x2="14" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={HEART_MAIN_PATH} fill={`url(#${heartGradId})`} />
      <path d={HEART_SHINE_PATH} fill={`url(#${shineGradId})`} />
    </svg>
  );
};

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  theme?: BrandLogoTheme;
  size?: BrandLogoSize;
  animated?: boolean;
  className?: string;
}

/**
 * Official I Love Captions brand wordmark: "I ♥ Captions"
 * Supports full horizontal, compact ("I ♥ C"), and heart-only icon variants
 * in both dark-background and light-background themes.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'full',
  theme = 'dark',
  size = 'md',
  animated = true,
  className = '',
}) => {
  const isLight = theme === 'light';

  const textSize =
    size === 'sm'
      ? 'text-[15px]'
      : size === 'lg'
      ? 'text-xl sm:text-2xl'
      : size === 'xl'
      ? 'text-2xl sm:text-3xl'
      : 'text-base sm:text-[19px]';

  const heartSize =
    size === 'sm'
      ? 'w-[16px] h-[16px]'
      : size === 'lg'
      ? 'w-6 h-6'
      : size === 'xl'
      ? 'w-7 h-7 sm:w-8 sm:h-8'
      : 'w-[18px] h-[18px] sm:w-[21px] sm:h-[21px]';

  const tileSize =
    size === 'sm'
      ? 'w-7 h-7'
      : size === 'lg'
      ? 'w-11 h-11'
      : size === 'xl'
      ? 'w-14 h-14'
      : 'w-9 h-9';

  if (variant === 'icon') {
    return (
      <span
        className={`group/brand inline-flex items-center justify-center select-none ${className}`}
      >
        <BrandHeartIcon
          backdrop={isLight ? 'light-tile' : 'dark-tile'}
          className={tileSize}
          animated={animated}
        />
        <span className="sr-only">I Love Captions</span>
      </span>
    );
  }

  const textColor = isLight ? 'text-slate-900' : 'text-white';
  const hoverWordColor = isLight
    ? 'group-hover/brand:text-slate-700'
    : 'group-hover/brand:text-pink-100';

  return (
    <span
      className={`group/brand inline-flex items-center gap-[5px] sm:gap-1.5 font-display font-extrabold tracking-[-0.025em] leading-none whitespace-nowrap select-none ${textSize} ${textColor} ${className}`}
    >
      <span className="transition-colors duration-200">I</span>
      <BrandHeartIcon className={heartSize} animated={animated} />
      <span className="sr-only">Love </span>
      <span className={`transition-colors duration-200 ${hoverWordColor}`}>
        {variant === 'compact' ? 'C' : 'Captions'}
      </span>
    </span>
  );
};

export interface BrandLoadingScreenProps {
  message?: string;
  fullHeight?: boolean;
}

/**
 * Consistent branded loading state for lazy-loaded routes and studio workspaces.
 */
export const BrandLoadingScreen: React.FC<BrandLoadingScreenProps> = ({
  message = 'Loading workspace...',
  fullHeight = false,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        fullHeight ? 'min-h-[100dvh]' : 'flex-1 py-24'
      } w-full bg-[#0B0C10] flex flex-col items-center justify-center gap-4 px-4 text-center`}
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-2xl bg-gradient-to-br from-pink-500/25 to-violet-500/25 blur-xl animate-pulse"
        />
        <BrandHeartIcon
          backdrop="dark-tile"
          className="relative w-12 h-12 sm:w-14 sm:h-14 shadow-lg shadow-pink-500/10"
          animated={false}
        />
      </div>

      <BrandLogo variant="full" theme="dark" size="md" animated={false} />

      <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin text-pink-400 shrink-0" />
        <span>{message}</span>
      </div>
    </div>
  );
};
