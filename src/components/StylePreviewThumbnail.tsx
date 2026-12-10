import React, { useEffect, useRef, useState } from 'react';
import { CaptionPreset } from '../types/caption';

interface StylePreviewThumbnailProps {
  preset: CaptionPreset;
  sampleText?: string;
  compact?: boolean;
  className?: string;
}

const RAINBOW_COLORS = ['#FACC15', '#34D399', '#38BDF8', '#A78BFA', '#F472B6'];

function getCssAnimClass(mode: CaptionPreset['style']['animationMode'], visible: boolean): string {
  if (!visible) return '';
  switch (mode) {
    case 'pop':
    case 'pop-in':
    case 'word-by-word':
      return 'cf-anim-pop';
    case 'bounce':
      return 'cf-anim-bounce';
    case 'shake':
      return 'cf-anim-shake';
    case 'glitch':
      return 'cf-anim-glitch';
    case 'slide-up':
      return 'cf-anim-slide-up';
    case 'slide-down':
      return 'cf-anim-slide-down';
    case 'zoom-in':
      return 'cf-anim-zoom';
    case 'fade':
    case 'fade-in':
    case 'fade-out':
      return 'cf-anim-fade';
    default:
      return '';
  }
}

function buildTextShadow(s: CaptionPreset['style']): string {
  const parts: string[] = [];

  if (s.colorEffect === 'rgb-split' || s.animationMode === 'glitch') {
    parts.push('-1.5px 0 0 rgba(255,42,109,0.85)', '1.5px 0 0 rgba(5,217,232,0.85)');
  }

  if (s.shadow3dDepth && s.shadow3dDepth > 0) {
    const col = s.shadowColor || '#1E1B4B';
    const steps = Math.min(4, s.shadow3dDepth);
    for (let i = 1; i <= steps; i++) {
      parts.push(`${i}px ${i}px 0 ${col}`);
    }
  }

  if (s.outlineWidth > 0 && !s.outlineOnly) {
    const c = s.outlineColor;
    parts.push(`1px 1px 0 ${c}`, `-1px -1px 0 ${c}`, `1px -1px 0 ${c}`, `-1px 1px 0 ${c}`);
  }

  if (s.glowIntensity > 0 && s.glowColor) {
    parts.push(`0 0 8px ${s.glowColor}`, `0 0 18px ${s.glowColor}`);
  } else if (s.shadowBlur > 0 || s.shadowOffsetY !== 0) {
    parts.push(`0 2px ${Math.min(12, Math.max(4, s.shadowBlur))}px ${s.shadowColor}`);
  }

  return parts.join(', ');
}

/**
 * Lightweight, lazy-observed GPU-composited thumbnail preview for caption styles.
 * Animations run only when scrolled into view to guarantee smooth 60fps across 35+ styles on mobile & desktop.
 */
export const StylePreviewThumbnail: React.FC<StylePreviewThumbnailProps> = React.memo(
  ({ preset, sampleText, compact = false, className = '' }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [inView, setInView] = useState(false);

    useEffect(() => {
      const el = containerRef.current;
      if (!el || typeof IntersectionObserver === 'undefined') {
        setInView(true);
        return;
      }
      const obs = new IntersectionObserver(
        (entries) => {
          setInView(entries[0]?.isIntersecting ?? false);
        },
        { rootMargin: '80px' }
      );
      obs.observe(el);
      return () => obs.disconnect();
    }, []);

    const s = preset.style;
    const rawWords = (sampleText || preset.sampleLine).trim().split(/\s+/).filter(Boolean);
    const words =
      s.animationMode === 'word-by-word'
        ? rawWords.slice(0, 1)
        : rawWords.slice(0, compact ? 3 : 4);
    const highlightIdx = words.length > 1 ? Math.min(words.length - 1, compact ? 1 : 2) : 0;

    const animClass = getCssAnimClass(s.animationMode, inView);
    const hasBg = s.backgroundOpacity > 0.08;
    const textShadow = buildTextShadow(s);

    const isGradientFill =
      s.colorEffect === 'gradient' ||
      s.colorEffect === 'animated-gradient' ||
      s.colorEffect === 'fire' ||
      s.gradientEnabled;

    const gradientCss =
      s.colorEffect === 'fire'
        ? 'linear-gradient(180deg, #FFFBEB 0%, #FACC15 35%, #F97316 70%, #DC2626 100%)'
        : s.colorEffect === 'animated-gradient'
        ? `linear-gradient(90deg, ${s.gradientFrom}, ${s.highlightColor}, ${s.gradientTo})`
        : `linear-gradient(90deg, ${s.gradientFrom}, ${s.gradientTo})`;

    return (
      <div
        ref={containerRef}
        className={`relative overflow-hidden flex items-center justify-center px-3 select-none ${
          compact ? 'h-14 rounded-lg' : 'h-24 rounded-xl'
        } ${className}`}
        style={{
          background:
            'radial-gradient(circle at 50% 20%, rgba(30,36,56,0.92), rgba(11,12,16,0.98) 78%)',
        }}
      >
        {/* Subtle dark studio frame sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 45%, rgba(99,102,241,0.08) 100%)',
          }}
        />

        <div
          className={`relative z-10 inline-flex flex-wrap items-center justify-center gap-x-1.5 max-w-full leading-tight ${
            s.animationMode === 'slide-up' ||
            s.animationMode === 'slide-down' ||
            s.animationMode === 'zoom-in' ||
            s.animationMode === 'fade' ||
            s.animationMode === 'fade-in' ||
            s.animationMode === 'fade-out'
              ? animClass
              : ''
          }`}
          style={{
            fontFamily: `"${s.fontFamily}", sans-serif`,
            fontWeight: s.fontWeight,
            fontStyle: s.italic ? 'italic' : 'normal',
            textTransform: s.uppercase ? 'uppercase' : 'none',
            letterSpacing: `${Math.min(2.4, Math.max(-0.5, s.letterSpacing * 0.65))}px`,
            fontSize: compact ? '13px' : '16px',
            backgroundColor: hasBg ? s.backgroundColor : undefined,
            opacity: 1,
            padding: hasBg ? (compact ? '3px 9px' : '5px 12px') : undefined,
            borderRadius: hasBg ? `${Math.min(14, Math.max(4, s.backgroundRadius * 0.65))}px` : undefined,
            border:
              hasBg && s.borderWidth && s.borderColor
                ? `1px solid ${s.borderColor}`
                : s.glassBackdrop
                ? '1px solid rgba(255,255,255,0.24)'
                : undefined,
            boxShadow: s.glassBackdrop ? 'inset 0 1px 0 rgba(255,255,255,0.22)' : undefined,
          }}
        >
          {words.map((word, idx) => {
            const isActive = idx === highlightIdx;
            const isWordMotion =
              isActive &&
              (s.animationMode === 'pop' ||
                s.animationMode === 'pop-in' ||
                s.animationMode === 'bounce' ||
                s.animationMode === 'shake' ||
                s.animationMode === 'glitch' ||
                s.animationMode === 'word-by-word');

            let wordColor: string | undefined = s.textColor;
            if (s.outlineOnly) {
              wordColor = isActive ? s.highlightColor : 'transparent';
            } else if (s.colorEffect === 'rainbow') {
              wordColor = RAINBOW_COLORS[idx % RAINBOW_COLORS.length];
            } else if (s.colorEffect === 'dual-color') {
              wordColor =
                idx % 2 === 0 ? s.highlightColor : s.secondaryColor || s.textColor;
            } else if (isActive && s.animationMode !== 'none' && s.animationMode !== 'fade' && s.animationMode !== 'fade-in' && s.animationMode !== 'fade-out') {
              wordColor = s.highlightColor;
            }

            const useGradOnWord =
              isGradientFill &&
              !s.outlineOnly &&
              (!isActive ||
                s.colorEffect === 'fire' ||
                s.colorEffect === 'animated-gradient' ||
                s.colorEffect === 'gradient');

            const isHighlightBox =
              isActive &&
              s.animationMode === 'highlight-box' &&
              s.highlightBgColor &&
              s.highlightBgColor !== 'transparent';

            return (
              <span
                key={`${preset.id}_${idx}`}
                className={`inline-block transition-transform ${isWordMotion ? animClass : ''}`}
                style={{
                  color: useGradOnWord ? 'transparent' : wordColor,
                  backgroundImage: useGradOnWord ? gradientCss : undefined,
                  WebkitBackgroundClip: useGradOnWord ? 'text' : undefined,
                  WebkitTextStroke: s.outlineOnly
                    ? `1.2px ${s.outlineColor || '#FFFFFF'}`
                    : undefined,
                  backgroundColor: isHighlightBox ? s.highlightBgColor : undefined,
                  padding: isHighlightBox ? '1px 5px' : undefined,
                  borderRadius: isHighlightBox ? '4px' : undefined,
                  textShadow: useGradOnWord ? undefined : textShadow || undefined,
                  filter:
                    useGradOnWord && s.glowIntensity > 0 && s.glowColor
                      ? `drop-shadow(0 0 6px ${s.glowColor})`
                      : undefined,
                }}
              >
                {s.animationMode === 'typewriter' && idx === words.length - 1 ? `${word}|` : word}
              </span>
            );
          })}
        </div>
      </div>
    );
  }
);

StylePreviewThumbnail.displayName = 'StylePreviewThumbnail';
