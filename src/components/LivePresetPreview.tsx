import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CaptionPreset, CaptionStyle } from '../types/caption';
import { buildWordsForSegment } from '../lib/subtitles';
import { renderCaptionToCanvas } from '../lib/captionRenderer';

interface LivePresetPreviewProps {
  preset: CaptionPreset;
  styleOverride?: CaptionStyle;
  backgroundImage?: string;
  aspect?: '16:9' | '9:16' | '4:3' | '1:1' | '4:5';
  customSampleText?: string;
  className?: string;
  animate?: boolean;
}

export const LivePresetPreview: React.FC<LivePresetPreviewProps> = ({
  preset,
  styleOverride,
  backgroundImage,
  aspect = '16:9',
  customSampleText,
  className = '',
  animate = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [inView, setInView] = useState(true);
  const [imgLoadedTick, setImgLoadedTick] = useState(0);

  const activeStyle = styleOverride ?? preset.style;

  // Pause animation loop automatically when scrolled out of viewport to save CPU/battery
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { rootMargin: '120px' }
    );
    obs.observe(canvas);
    return () => obs.disconnect();
  }, []);

  const sampleSegment = useMemo(() => {
    const text = (customSampleText || preset.sampleLine).trim();
    const duration = 3.2;
    return {
      id: `preview_${preset.id}`,
      start: 0,
      end: duration,
      text,
      // Synthetic live preview explicitly supplies word-level timestamps so word animations demonstrate accurately
      hasWordTimestamps: true,
      words: buildWordsForSegment(text, 0, duration),
    };
  }, [preset.id, preset.sampleLine, customSampleText]);

  useEffect(() => {
    if (!backgroundImage) {
      imgRef.current = null;
      setImgLoadedTick((t) => t + 1);
      return;
    }
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
      setImgLoadedTick((t) => t + 1);
    };
    img.src = backgroundImage;
    return () => {
      active = false;
    };
  }, [backgroundImage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims: Record<NonNullable<LivePresetPreviewProps['aspect']>, [number, number]> = {
      '16:9': [800, 450],
      '9:16': [540, 960],
      '4:3': [640, 480],
      '1:1': [640, 640],
      '4:5': [576, 720],
    };
    const [width, height] = dims[aspect] ?? [800, 450];
    canvas.width = width;
    canvas.height = height;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTs = performance.now();

    const draw = (now: number) => {
      const shouldRun = animate && !reducedMotion && inView;
      const elapsedSec = shouldRun ? ((now - startTs) / 1000) % 3.2 : 1.35;

      ctx.fillStyle = '#12141E';
      ctx.fillRect(0, 0, width, height);

      if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
        const img = imgRef.current;
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const dstRatio = width / height;
        let dw = width;
        let dh = height;
        let dx = 0;
        let dy = 0;
        if (imgRatio > dstRatio) {
          dh = height;
          dw = height * imgRatio;
          dx = (width - dw) / 2;
        } else {
          dw = width;
          dh = width / imgRatio;
          dy = (height - dh) / 2;
        }
        ctx.drawImage(img, dx, dy, dw, dh);

        const scrim = ctx.createLinearGradient(0, height * 0.35, 0, height);
        scrim.addColorStop(0, 'rgba(11,12,16,0.08)');
        scrim.addColorStop(0.65, 'rgba(11,12,16,0.45)');
        scrim.addColorStop(1, 'rgba(11,12,16,0.78)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, width, height);
        bgGrad.addColorStop(0, '#161926');
        bgGrad.addColorStop(1, '#0D0F17');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      const previewStyle: CaptionStyle = {
        ...activeStyle,
        verticalOffset: backgroundImage ? Math.min(82, activeStyle.verticalOffset) : 54,
        fontSize: Math.round(activeStyle.fontSize * (backgroundImage ? 1.12 : 1.32)),
      };

      renderCaptionToCanvas(ctx, width, height, sampleSegment, previewStyle, elapsedSec);

      if (shouldRun) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [preset, activeStyle, sampleSegment, aspect, animate, backgroundImage, inView, imgLoadedTick]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Live preview of ${preset.name} caption style`}
      className={`w-full h-full object-cover block ${className}`}
    />
  );
};
