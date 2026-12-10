import {
  CaptionSegment,
  CaptionStyle,
  CaptionWord,
  SubtitleTrack,
  VideoFramingMode,
} from '../types/caption';
import { DEFAULT_SUBTITLE_TRACKS, findActiveSegmentsByTrack } from './timelineEngine';
import { applyTextCase, resolveSafeFontStack } from './fontManager';

const RAINBOW_PALETTE = [
  '#FACC15',
  '#34D399',
  '#38BDF8',
  '#A78BFA',
  '#F472B6',
  '#FB923C',
];

export function hexToRgba(hex: string, alpha: number): string {
  const safeAlpha = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1;
  if (!hex || typeof hex !== 'string') return `rgba(0, 0, 0, ${safeAlpha})`;
  const trimmed = hex.trim();
  if (trimmed.startsWith('rgba') || trimmed.startsWith('rgb')) return trimmed;
  const clean = trimmed.replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
  }
  return `rgba(0, 0, 0, ${safeAlpha})`;
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function findActiveSegment(
  segments: CaptionSegment[],
  currentTime: number
): CaptionSegment | null {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (currentTime >= seg.start && currentTime <= seg.end) {
      return seg;
    }
  }
  return null;
}

/**
 * Computes proportional cover and contain draw rectangles so the original video is NEVER stretched or distorted.
 */
export function computeVideoDrawRects(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): {
  cover: { x: number; y: number; w: number; h: number };
  contain: { x: number; y: number; w: number; h: number };
} {
  const safeSrcW = Math.max(2, srcWidth || dstWidth);
  const safeSrcH = Math.max(2, srcHeight || dstHeight);
  const srcRatio = safeSrcW / safeSrcH;
  const dstRatio = dstWidth / dstHeight;

  let coverW = dstWidth;
  let coverH = dstHeight;
  let coverX = 0;
  let coverY = 0;
  if (srcRatio > dstRatio) {
    coverH = dstHeight;
    coverW = dstHeight * srcRatio;
    coverX = (dstWidth - coverW) / 2;
  } else {
    coverW = dstWidth;
    coverH = dstWidth / srcRatio;
    coverY = (dstHeight - coverH) / 2;
  }

  let containW = dstWidth;
  let containH = dstHeight;
  let containX = 0;
  let containY = 0;
  if (srcRatio > dstRatio) {
    containW = dstWidth;
    containH = dstWidth / srcRatio;
    containY = (dstHeight - containH) / 2;
  } else {
    containH = dstHeight;
    containW = dstHeight * srcRatio;
    containX = (dstWidth - containW) / 2;
  }

  return {
    cover: { x: coverX, y: coverY, w: coverW, h: coverH },
    contain: { x: containX, y: containY, w: containW, h: containH },
  };
}

/**
 * Draws the source video onto a target Canvas 2D context with zero distortion,
 * supporting Crop-to-Fill ('cover'), Fit + Blurred Video Background ('contain-blur'),
 * and Fit + Solid Background Fill ('contain-color').
 */
export function drawVideoFrameWithFraming(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
  fitMode: VideoFramingMode,
  backgroundColor: string,
  blurIntensity: number
): void {
  const { cover, contain } = computeVideoDrawRects(srcWidth, srcHeight, dstWidth, dstHeight);

  ctx.save();
  ctx.fillStyle = fitMode === 'contain-color' ? backgroundColor || '#000000' : '#000000';
  ctx.fillRect(0, 0, dstWidth, dstHeight);

  if (fitMode === 'cover') {
    ctx.drawImage(source, cover.x, cover.y, cover.w, cover.h);
  } else if (fitMode === 'contain-blur') {
    const blurPx = Math.max(4, Math.round(blurIntensity * (Math.min(dstWidth, dstHeight) / 720)));
    const bleed = blurPx * 2.2;
    const supportsFilter = typeof ctx.filter === 'string';
    ctx.save();
    if (supportsFilter) {
      ctx.filter = `blur(${blurPx}px) brightness(0.55) saturate(1.15)`;
    }
    ctx.drawImage(
      source,
      cover.x - bleed,
      cover.y - bleed,
      cover.w + bleed * 2,
      cover.h + bleed * 2
    );
    ctx.restore();

    if (!supportsFilter) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 0, dstWidth, dstHeight);
    }

    ctx.drawImage(source, contain.x, contain.y, contain.w, contain.h);
  } else {
    ctx.drawImage(source, contain.x, contain.y, contain.w, contain.h);
  }

  ctx.restore();
}

/**
 * Returns safe-area bounding box (in pixels) for captions on any aspect ratio,
 * preventing cutoffs on Reels/TikTok/Shorts/9:21/21:9 screens.
 */
export function getCaptionSafeArea(canvasWidth: number, canvasHeight: number): {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
} {
  const aspect = canvasWidth / Math.max(1, canvasHeight);
  const padXRatio = aspect < 0.7 ? 0.07 : 0.08;
  const padTopRatio = aspect < 0.7 ? 0.09 : 0.07;
  const padBottomRatio = aspect < 0.7 ? 0.11 : 0.08;

  const left = canvasWidth * padXRatio;
  const right = canvasWidth * (1 - padXRatio);
  const top = canvasHeight * padTopRatio;
  const bottom = canvasHeight * (1 - padBottomRatio);

  return {
    left,
    right,
    top,
    bottom,
    width: Math.max(40, right - left),
    height: Math.max(40, bottom - top),
  };
}

/**
 * Draws a subtle dashed safe-area frame overlay during live editing (never burned into export).
 */
export function drawSafeAreaGuides(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number
): void {
  const safe = getCaptionSafeArea(canvasWidth, canvasHeight);
  ctx.save();
  ctx.strokeStyle = 'rgba(129, 140, 248, 0.55)';
  ctx.lineWidth = Math.max(1, Math.round(Math.min(canvasWidth, canvasHeight) / 500));
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(safe.left, safe.top, safe.width, safe.height);

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
  const cx = canvasWidth / 2;
  const cy = canvasHeight / 2;
  const tick = Math.max(8, Math.min(canvasWidth, canvasHeight) * 0.02);
  ctx.beginPath();
  ctx.moveTo(cx - tick, cy);
  ctx.lineTo(cx + tick, cy);
  ctx.moveTo(cx, cy - tick);
  ctx.lineTo(cx, cy + tick);
  ctx.stroke();
  ctx.restore();
}

interface PositionedWord {
  word: CaptionWord;
  wordIndex: number;
  displayText: string;
  width: number;
  isActive: boolean;
  isPast: boolean;
}

/**
 * Unified Canvas 2D caption renderer shared by Live Video Preview, Live Preset Previews,
 * and Final MP4/WebM Video Export.
 *
 * - Supports all 35+ styles and all 12+ animation modes synchronized to timestamps.
 * - Respects honest word-level vs sentence-level timestamp availability (`segment.hasWordTimestamps`).
 * - Enforces safe-area containment across all 12 aspect ratios and custom W×H dimensions.
 */
export function renderCaptionToCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  segment: CaptionSegment | null,
  style: CaptionStyle,
  currentTime: number
): void {
  if (!segment || !segment.text.trim()) return;

  const safe = getCaptionSafeArea(canvasWidth, canvasHeight);
  const speed = Math.max(0.5, Math.min(2.5, style.animationSpeed ?? 1));

  // Aspect-aware scaling so typography stays well-proportioned from 9:21 ultra-vertical to 21:9 cinematic
  const minDim = Math.min(canvasWidth, canvasHeight);
  const rawScale = minDim / 1080;
  const aspectRatio = canvasWidth / Math.max(1, canvasHeight);
  const aspectCompensation = aspectRatio < 0.5 ? 0.86 : aspectRatio > 2.1 ? 0.92 : 1;
  const scaleFactor = Math.max(0.32, rawScale * aspectCompensation);

  let fontSize = Math.max(14, Math.round(style.fontSize * scaleFactor));
  const outlineWidth = style.outlineWidth * scaleFactor;
  const shadowBlur = style.shadowBlur * scaleFactor;
  const shadowOffsetX = (style.shadowOffsetX ?? 0) * scaleFactor;
  const shadowOffsetY = style.shadowOffsetY * scaleFactor;
  const padX = style.backgroundPaddingX * scaleFactor;
  const padY = style.backgroundPaddingY * scaleFactor;
  const bgRadius = style.backgroundRadius * scaleFactor;
  const letterSpacing = style.letterSpacing * scaleFactor;
  const extraWordSpacing = (style.wordSpacing ?? 0) * scaleFactor;

  const segDuration = Math.max(0.12, segment.end - segment.start);
  const segElapsed = Math.max(0, currentTime - segment.start);
  const segRemaining = Math.max(0, segment.end - currentTime);
  const animMode = style.animationMode;

  // Honest word-level timestamp detection:
  // Only activate per-word timing when genuine word timestamps exist on the segment.
  const hasWordTiming =
    segment.hasWordTimestamps === true && Array.isArray(segment.words) && segment.words.length > 0;

  ctx.save();

  // Compute segment-level entrance/exit motion (Fade In, Fade Out, Slide Up/Down, Zoom In, Pop/Bounce fallback)
  let blockAlpha = 1;
  let blockOffsetX = 0;
  let blockOffsetY = 0;
  let blockScale = 1;

  const enterDur = Math.min(segDuration * 0.45, 0.24 / speed);
  const exitDur = Math.min(segDuration * 0.45, 0.24 / speed);

  if (animMode === 'fade-in') {
    blockAlpha = easeOutCubic(segElapsed / Math.max(0.04, enterDur));
  } else if (animMode === 'fade-out') {
    blockAlpha = easeOutCubic(segRemaining / Math.max(0.04, exitDur));
  } else if (animMode === 'fade') {
    const enterA = easeOutCubic(segElapsed / Math.max(0.04, enterDur));
    const exitA = easeOutCubic(segRemaining / Math.max(0.04, exitDur));
    blockAlpha = Math.min(enterA, exitA);
  } else if (animMode === 'slide-up') {
    const p = easeOutCubic(segElapsed / Math.max(0.05, enterDur));
    blockAlpha = Math.min(1, p * 1.4);
    blockOffsetY = (1 - p) * fontSize * 0.65;
  } else if (animMode === 'slide-down') {
    const p = easeOutCubic(segElapsed / Math.max(0.05, enterDur));
    blockAlpha = Math.min(1, p * 1.4);
    blockOffsetY = -(1 - p) * fontSize * 0.65;
  } else if (animMode === 'zoom-in') {
    const p = easeOutBack(segElapsed / Math.max(0.06, enterDur));
    blockAlpha = Math.min(1, easeOutCubic(segElapsed / Math.max(0.04, enterDur * 0.7)));
    blockScale = 0.72 + 0.28 * p;
  } else if ((animMode === 'pop' || animMode === 'pop-in') && !hasWordTiming) {
    // Sentence-level pop-in when only sentence timestamps are available
    const p = easeOutBack(segElapsed / Math.max(0.06, enterDur));
    blockScale = 0.84 + 0.16 * p;
  } else if (animMode === 'bounce' && !hasWordTiming) {
    const p = Math.min(1, segElapsed / Math.max(0.08, 0.36 / speed));
    blockOffsetY = -Math.abs(Math.sin(p * Math.PI * 1.5)) * (1 - p) * fontSize * 0.48;
  } else if (animMode === 'shake' && !hasWordTiming) {
    const burst = Math.max(0, 1 - segElapsed / (0.35 / speed));
    const freq = currentTime * 48 * speed;
    blockOffsetX = Math.sin(freq) * fontSize * 0.08 * (0.25 + burst * 0.75);
    blockOffsetY = Math.cos(freq * 1.3) * fontSize * 0.05 * (0.25 + burst * 0.75);
  } else if (animMode === 'glitch' && !hasWordTiming) {
    const glitchPulse = Math.sin(currentTime * 34 * speed);
    if (glitchPulse > 0.72) {
      blockOffsetX = Math.sin(currentTime * 190) * fontSize * 0.08;
    }
  }

  ctx.globalAlpha = Math.max(0.02, Math.min(1, blockAlpha));

  const fontStyle = style.italic ? 'italic' : 'normal';
  const safeFont = resolveSafeFontStack(style.fontFamily);
  const applyFont = (sizePx: number) => {
    ctx.font = `${fontStyle} ${style.fontWeight} ${sizePx}px ${safeFont.stack}`;
  };
  applyFont(fontSize);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
  }

  // Build words array preserving real word timestamps if available
  const baseWords: CaptionWord[] =
    segment.words && segment.words.length > 0
      ? segment.words
      : segment.text
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((t, i) => ({
            id: `${segment.id}_${i}`,
            text: t,
            start: segment.start,
            end: segment.end,
          }));

  // Typewriter animation reveals characters progressively across the segment duration
  let visibleWords: CaptionWord[] = baseWords;
  let typewriterCursorActive = false;

  if (animMode === 'typewriter') {
    const fullText = baseWords.map((w) => w.text).join(' ');
    const revealWindow = Math.max(0.15, (segDuration * 0.85) / speed);
    const ratio = Math.max(0, Math.min(1, segElapsed / revealWindow));
    const charsToShow = Math.max(1, Math.ceil(fullText.length * ratio));
    const sliced = fullText.slice(0, charsToShow);
    typewriterCursorActive = ratio < 0.99 && Math.floor(currentTime * 5 * speed) % 2 === 0;
    const tokens = sliced.split(/\s+/).filter(Boolean);
    visibleWords = tokens.map((tok, idx) => ({
      ...(baseWords[idx] ?? {
        id: `${segment.id}_tw_${idx}`,
        start: segment.start,
        end: segment.end,
      }),
      text: idx === tokens.length - 1 && typewriterCursorActive ? `${tok}|` : tok,
    }));
  } else if (animMode === 'word-by-word' && hasWordTiming) {
    // Only isolate a single active spoken word when authentic word-level timestamps exist
    const active =
      baseWords.find((w) => currentTime >= w.start && currentTime <= w.end) ??
      baseWords.reduce((closest, w) =>
        Math.abs(w.start - currentTime) < Math.abs(closest.start - currentTime) ? w : closest
      );
    visibleWords = active ? [active] : baseWords.slice(0, 1);
  }

  const maxLineWidth = Math.max(60, safe.width - padX * 2);

  // Shrink font proportionally if any single word exceeds safe width (e.g. long word on 9:21)
  const longestWordWidth = visibleWords.reduce((maxW, w) => {
    const text = applyTextCase(w.text, style);
    return Math.max(maxW, ctx.measureText(text).width);
  }, 0);
  if (longestWordWidth > maxLineWidth && longestWordWidth > 0) {
    fontSize = Math.max(12, Math.floor(fontSize * (maxLineWidth / longestWordWidth) * 0.94));
    applyFont(fontSize);
  }

  const spaceWidth = Math.max(2, ctx.measureText(' ').width + letterSpacing * 0.5 + extraWordSpacing);

  // Break visible words into balanced lines respecting both maxWordsPerLine and safe maxLineWidth
  const lines: PositionedWord[][] = [];
  let currentLine: PositionedWord[] = [];
  let currentLineWidth = 0;

  visibleWords.forEach((w, wordIndex) => {
    const displayText = applyTextCase(w.text, style);
    const width = ctx.measureText(displayText).width;
    const isActive = hasWordTiming ? currentTime >= w.start && currentTime <= w.end : false;
    const isPast = hasWordTiming ? currentTime > w.end : false;

    const wouldExceedWidth =
      currentLine.length > 0 && currentLineWidth + spaceWidth + width > maxLineWidth;
    const effectiveMaxWords =
      animMode === 'word-by-word' && !hasWordTiming ? Math.max(3, style.maxWordsPerLine) : style.maxWordsPerLine;
    const wouldExceedWords = effectiveMaxWords > 0 && currentLine.length >= effectiveMaxWords;

    if (wouldExceedWidth || wouldExceedWords) {
      lines.push(currentLine);
      currentLine = [];
      currentLineWidth = 0;
    }

    currentLine.push({ word: w, wordIndex, displayText, width, isActive, isPast });
    currentLineWidth += (currentLine.length > 1 ? spaceWidth : 0) + width;
  });
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  const lineHeightPx = fontSize * style.lineHeight;
  const totalBlockHeight = lines.length * lineHeightPx;

  const lineWidths = lines.map(
    (line) => line.reduce((sum, item) => sum + item.width, 0) + Math.max(0, line.length - 1) * spaceWidth
  );
  const maxBlockWidth = Math.max(...lineWidths, 0);

  // Vertical anchor clamped strictly inside safe area
  const anchorY = (style.verticalOffset / 100) * canvasHeight;
  const minTopY = safe.top + padY;
  const maxTopY = Math.max(minTopY, safe.bottom - totalBlockHeight - padY);
  const blockTopY = Math.max(minTopY, Math.min(maxTopY, anchorY - totalBlockHeight / 2));

  // Horizontal anchor clamped strictly inside safe area
  const horizontalPct = typeof style.horizontalOffset === 'number' ? style.horizontalOffset : 50;
  const minBlockLeft = safe.left + padX;
  const maxBlockLeft = Math.max(minBlockLeft, safe.right - maxBlockWidth - padX);

  let blockLeftX: number;
  if (style.alignment === 'left' && horizontalPct === 50) {
    blockLeftX = minBlockLeft;
  } else if (style.alignment === 'right' && horizontalPct === 50) {
    blockLeftX = maxBlockLeft;
  } else {
    const desiredCenterX = (horizontalPct / 100) * canvasWidth;
    blockLeftX = Math.max(
      minBlockLeft,
      Math.min(maxBlockLeft, desiredCenterX - maxBlockWidth / 2)
    );
  }

  const blockCenterX = blockLeftX + maxBlockWidth / 2;
  const blockCenterY = blockTopY + totalBlockHeight / 2;

  // Apply segment-level entrance transform around caption block center
  ctx.translate(blockCenterX + blockOffsetX, blockCenterY + blockOffsetY);
  if (blockScale !== 1) {
    ctx.scale(blockScale, blockScale);
  }
  ctx.translate(-blockCenterX, -blockCenterY);

  const getLineStartX = (lineW: number): number => {
    if (style.alignment === 'left') return blockLeftX;
    if (style.alignment === 'right') return blockLeftX + (maxBlockWidth - lineW);
    return blockLeftX + (maxBlockWidth - lineW) / 2;
  };

  // Draw unified container background behind the entire caption block when backgroundOpacity > 0
  if (style.backgroundOpacity > 0 && maxBlockWidth > 0) {
    const bgX = blockLeftX - padX;
    const bgY = blockTopY - padY;
    const bgW = maxBlockWidth + padX * 2;
    const bgH = totalBlockHeight + padY * 2;

    ctx.save();
    ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
    drawRoundedRect(ctx, bgX, bgY, bgW, bgH, bgRadius);
    ctx.fill();

    // Subtle specular frost highlight for Glass Text style
    if (style.glassBackdrop) {
      const sheen = ctx.createLinearGradient(bgX, bgY, bgX, bgY + bgH);
      sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
      sheen.addColorStop(0.48, 'rgba(255,255,255,0.04)');
      sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = sheen;
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, bgRadius);
      ctx.fill();
    }

    // Optional border (Glass Text, Modern Interview, Bubble Pop, Retro Vintage, Pastel Pop, Typewriter)
    if (style.borderWidth && style.borderWidth > 0 && style.borderColor) {
      ctx.strokeStyle = style.borderColor;
      ctx.lineWidth = Math.max(1, style.borderWidth * scaleFactor);
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, bgRadius);
      ctx.stroke();
    }
    ctx.restore();
  }

  const colorEffect = style.colorEffect ?? (style.gradientEnabled ? 'gradient' : 'solid');
  const depth3d = Math.max(0, Math.min(8, Math.round(style.shadow3dDepth ?? 0)));

  // Render each line and word
  lines.forEach((line, lineIdx) => {
    const lineW = lineWidths[lineIdx];
    let cursorX = getLineStartX(lineW);
    const lineCenterY = blockTopY + lineIdx * lineHeightPx + lineHeightPx / 2;

    for (const item of line) {
      const wordCenterX = cursorX + item.width / 2;
      const wordElapsed = hasWordTiming ? Math.max(0, currentTime - item.word.start) : segElapsed;

      const isHighlighted =
        item.isActive ||
        (hasWordTiming && animMode === 'karaoke' && item.isPast) ||
        Boolean(item.word.emphasized);

      // Compute per-word motion synchronized to authentic word timestamps
      let wordScale = 1;
      let wordOffsetX = 0;
      let wordOffsetY = 0;

      if (hasWordTiming && item.isActive) {
        if (animMode === 'pop' || animMode === 'pop-in' || animMode === 'word-by-word') {
          const p = easeOutBack(wordElapsed / Math.max(0.05, 0.16 / speed));
          wordScale = 1 + 0.14 * Math.min(1.15, p);
        } else if (animMode === 'bounce') {
          const p = Math.min(1, wordElapsed / Math.max(0.08, 0.28 / speed));
          wordOffsetY = -Math.sin(p * Math.PI) * fontSize * 0.28;
          wordScale = 1 + Math.sin(p * Math.PI) * 0.08;
        } else if (animMode === 'word-highlight') {
          const p = easeOutCubic(wordElapsed / Math.max(0.05, 0.12 / speed));
          wordScale = 1 + 0.06 * p;
        } else if (animMode === 'shake') {
          const freq = currentTime * 54 * speed + item.wordIndex * 1.7;
          wordOffsetX = Math.sin(freq) * fontSize * 0.085;
          wordOffsetY = Math.cos(freq * 1.4) * fontSize * 0.06;
          wordScale = 1.08;
        } else if (animMode === 'glitch') {
          const pulse = Math.sin(currentTime * 42 * speed + item.wordIndex * 3.1);
          if (pulse > 0.45) {
            wordOffsetX = Math.sin(currentTime * 210 + item.wordIndex) * fontSize * 0.09;
          }
          wordScale = 1.05;
        }
      }

      ctx.save();
      ctx.translate(wordCenterX + wordOffsetX, lineCenterY + wordOffsetY);
      if (wordScale !== 1) {
        ctx.scale(wordScale, wordScale);
      }

      // Draw active highlight box behind individual word when highlight-box mode & word timing is active
      if (
        item.isActive &&
        animMode === 'highlight-box' &&
        style.highlightBgColor &&
        style.highlightBgColor !== 'transparent'
      ) {
        const boxPadX = Math.max(8, fontSize * 0.22);
        const boxPadY = Math.max(4, fontSize * 0.14);
        ctx.save();
        ctx.fillStyle = style.highlightBgColor;
        drawRoundedRect(
          ctx,
          -item.width / 2 - boxPadX,
          -fontSize * 0.56 - boxPadY / 2,
          item.width + boxPadX * 2,
          fontSize * 1.12 + boxPadY,
          Math.max(6, fontSize * 0.18)
        );
        ctx.fill();
        ctx.restore();
      }

      // 3D Extruded Shadow layers (drawn behind outline/fill for 3D Shadow, Comic Style, Retro Vintage)
      if (depth3d > 0) {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        const stepX = (shadowOffsetX !== 0 ? Math.sign(shadowOffsetX) : 1) * Math.max(1, scaleFactor * 1.6);
        const stepY = (shadowOffsetY !== 0 ? Math.sign(shadowOffsetY) : 1) * Math.max(1, scaleFactor * 1.6);
        ctx.fillStyle = style.shadowColor || '#1E1B4B';
        for (let d = depth3d; d >= 1; d--) {
          ctx.fillText(item.displayText, -item.width / 2 + stepX * d, stepY * d);
        }
        ctx.restore();
      }

      // RGB Chromatic Split pass (RGB Text & Glitch Effect)
      if (colorEffect === 'rgb-split' || animMode === 'glitch') {
        const jitter =
          animMode === 'glitch'
            ? (1 + Math.abs(Math.sin(currentTime * 36 * speed + item.wordIndex))) * Math.max(2, fontSize * 0.055)
            : Math.max(2, fontSize * 0.048);
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = ctx.globalAlpha * 0.78;
        ctx.fillStyle = '#FF2A6D';
        ctx.fillText(item.displayText, -item.width / 2 - jitter, -jitter * 0.25);
        ctx.fillStyle = '#05D9E8';
        ctx.fillText(item.displayText, -item.width / 2 + jitter, jitter * 0.25);
        ctx.restore();
      }

      // Apply shadow or neon glow
      if (style.glowIntensity > 0 && style.glowColor) {
        ctx.shadowColor = style.glowColor;
        ctx.shadowBlur = style.glowIntensity * Math.max(0.5, scaleFactor);
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      } else if (depth3d === 0 && (shadowBlur > 0 || shadowOffsetY !== 0 || shadowOffsetX !== 0)) {
        ctx.shadowColor = style.shadowColor;
        ctx.shadowBlur = shadowBlur;
        ctx.shadowOffsetX = shadowOffsetX;
        ctx.shadowOffsetY = shadowOffsetY;
      }

      // Draw outline stroke first
      if (outlineWidth > 0) {
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = outlineWidth;
        ctx.strokeStyle = style.outlineColor;
        ctx.strokeText(item.displayText, -item.width / 2, 0);
      }

      // Determine fill style (custom word color > outline-only hollow logic > color effects > highlight > base)
      const isHighlightableAnim =
        animMode !== 'none' &&
        animMode !== 'fade' &&
        animMode !== 'fade-in' &&
        animMode !== 'fade-out';

      let fillStyle: string | CanvasGradient | null = style.textColor;

      if (item.word.customColor) {
        fillStyle = item.word.customColor;
      } else if (style.outlineOnly) {
        // Minimal Outline: hollow interior by default, fills solid highlight color on active word
        fillStyle = isHighlighted ? style.highlightColor : 'rgba(255,255,255,0.06)';
      } else if (colorEffect === 'rainbow') {
        const safeTime = Math.max(0, Number.isFinite(currentTime) ? currentTime : 0);
        const idx =
          (item.wordIndex + Math.floor(safeTime * 1.5 * speed)) % RAINBOW_PALETTE.length;
        fillStyle = isHighlighted || !hasWordTiming ? RAINBOW_PALETTE[idx] : style.textColor;
      } else if (colorEffect === 'fire') {
        const flicker = Math.sin(currentTime * 16 * speed + item.wordIndex) * 0.08;
        const grad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
        grad.addColorStop(0, '#FFFBEB');
        grad.addColorStop(Math.max(0.15, Math.min(0.45, 0.32 + flicker)), '#FACC15');
        grad.addColorStop(0.68, '#F97316');
        grad.addColorStop(1, '#DC2626');
        fillStyle = grad;
      } else if (colorEffect === 'animated-gradient') {
        const phase = (currentTime * 0.7 * speed) % 1;
        const shift = (phase - 0.5) * item.width * 1.4;
        const grad = ctx.createLinearGradient(
          -item.width / 2 + shift,
          -fontSize / 2,
          item.width / 2 + shift,
          fontSize / 2
        );
        grad.addColorStop(0, style.gradientFrom);
        grad.addColorStop(0.5, style.highlightColor);
        grad.addColorStop(1, style.gradientTo);
        fillStyle = grad;
      } else if (colorEffect === 'dual-color') {
        if (isHighlighted && isHighlightableAnim) {
          fillStyle =
            item.wordIndex % 2 === 0
              ? style.highlightColor
              : style.secondaryColor || style.highlightColor;
        } else if (!hasWordTiming) {
          fillStyle = item.wordIndex % 2 === 0 ? style.textColor : style.secondaryColor || style.highlightColor;
        } else {
          fillStyle = style.textColor;
        }
      } else if (isHighlighted && isHighlightableAnim) {
        fillStyle = style.highlightColor;
      } else if (colorEffect === 'gradient' || style.gradientEnabled) {
        const grad = ctx.createLinearGradient(
          -item.width / 2,
          -fontSize / 2,
          item.width / 2,
          fontSize / 2
        );
        grad.addColorStop(0, style.gradientFrom);
        grad.addColorStop(1, style.gradientTo);
        fillStyle = grad;
      }

      if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fillText(item.displayText, -item.width / 2, 0);
      }

      // Extra bloom pass for strong neon/fire glow on active words
      if (style.glowIntensity > 10 && style.glowColor && (item.isActive || !hasWordTiming)) {
        ctx.shadowBlur = style.glowIntensity * 1.3 * Math.max(0.5, scaleFactor);
        ctx.fillText(item.displayText, -item.width / 2, 0);
      }

      ctx.restore();
      cursorX += item.width + spaceWidth;
    }
  });

  ctx.restore();
}

/**
 * Renders all currently active visible multi-track captions (Primary, Secondary, Translated,
 * and Text Overlays) in non-colliding vertical bands so Live Preview and Final Export stay 1:1.
 */
export function renderMultiTrackCaptionsToCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  segments: CaptionSegment[],
  tracks: SubtitleTrack[] | undefined,
  baseStyle: CaptionStyle,
  currentTime: number
): void {
  const effectiveTracks = tracks && tracks.length > 0 ? tracks : DEFAULT_SUBTITLE_TRACKS;
  const activeItems = findActiveSegmentsByTrack(segments, effectiveTracks, currentTime);
  if (activeItems.length === 0) return;

  const hasPrimary = activeItems.some((item) => item.track.type === 'primary');

  for (const { segment, track } of activeItems) {
    if (track.type === 'primary') {
      renderCaptionToCanvas(ctx, canvasWidth, canvasHeight, segment, baseStyle, currentTime);
      continue;
    }

    // Derive clean non-colliding track style from the active base style
    let verticalOffset = track.verticalOffsetOverride ?? baseStyle.verticalOffset;
    if (hasPrimary && Math.abs(verticalOffset - baseStyle.verticalOffset) < 12) {
      // Shift cleanly above or below primary caption so two visible tracks never collide
      verticalOffset =
        baseStyle.verticalOffset > 50
          ? Math.max(14, baseStyle.verticalOffset - 16)
          : Math.min(88, baseStyle.verticalOffset + 16);
    }

    const fontScale = track.fontScale ?? 0.85;
    const trackStyle: CaptionStyle = {
      ...baseStyle,
      fontSize: Math.max(22, Math.round(baseStyle.fontSize * fontScale)),
      verticalOffset,
      horizontalOffset: 50,
      ...(track.type === 'translated'
        ? {
            backgroundOpacity: Math.max(baseStyle.backgroundOpacity, 0.55),
            backgroundColor: '#0B0C10',
            textColor: '#E2E8F0',
          }
        : track.type === 'overlay'
        ? {
            backgroundOpacity: Math.max(baseStyle.backgroundOpacity, 0.6),
            backgroundColor: '#111827',
            borderWidth: Math.max(baseStyle.borderWidth ?? 0, 1.5),
            borderColor: 'rgba(245, 158, 11, 0.55)',
          }
        : {}),
    };

    renderCaptionToCanvas(ctx, canvasWidth, canvasHeight, segment, trackStyle, currentTime);
  }
}
