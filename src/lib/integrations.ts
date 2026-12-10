/**
 * Optional, privacy-respecting integration helpers for Google Search Console,
 * Google Analytics 4 (GA4), and Google AdSense.
 *
 * IMPORTANT:
 * - Zero hardcoded or placeholder tracking IDs.
 * - Third-party scripts are NEVER loaded unless valid environment variables
 *   are explicitly configured at build/deploy time.
 * - AdSense is strictly disabled on interactive editor/project routes so ads
 *   never interfere with video upload, playback, timeline, or export controls.
 */

const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,16}$/;
const ADSENSE_CLIENT_PATTERN = /^ca-pub-\d{10,20}$/;
const CONSENT_STORAGE_KEY = 'ilc_privacy_consent_v1';

export type ConsentStatus = 'unset' | 'accepted' | 'essential_only';

function readEnv(key: string): string {
  try {
    const val = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

export function getSupportEmail(): string {
  const configured = readEnv('VITE_SUPPORT_EMAIL');
  if (configured && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configured)) {
    return configured;
  }
  return 'support@ilovecaptions.com';
}

export function getGoogleSiteVerificationToken(): string {
  return readEnv('VITE_GSC_VERIFICATION');
}

export function getGa4MeasurementId(): string | null {
  const id = readEnv('VITE_GA4_MEASUREMENT_ID');
  return GA4_ID_PATTERN.test(id) ? id : null;
}

export function getAdSenseClientId(): string | null {
  const id = readEnv('VITE_ADSENSE_CLIENT_ID');
  return ADSENSE_CLIENT_PATTERN.test(id) ? id : null;
}

export function hasOptionalThirdPartyIntegrations(): boolean {
  return Boolean(getGa4MeasurementId() || getAdSenseClientId());
}

export function getStoredConsent(): ConsentStatus {
  if (typeof window === 'undefined') return 'unset';
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (raw === 'accepted' || raw === 'essential_only') return raw;
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
  return 'unset';
}

export function setStoredConsent(status: 'accepted' | 'essential_only'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, status);
    window.dispatchEvent(new CustomEvent('ilc:consent-change', { detail: status }));
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Routes where advertisements must NEVER be loaded or rendered so the core
 * browser video editor and user project management remain completely unobstructed.
 */
export function isAdRestrictedRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    normalized === '/video-caption-generator' ||
    normalized === '/projects' ||
    normalized === '/srt-editor'
  );
}

let gaLoaded = false;
let adSenseLoaded = false;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: unknown[];
  }
}

export function ensureGoogleSiteVerificationMeta(): void {
  if (typeof document === 'undefined') return;
  const token = getGoogleSiteVerificationToken();
  if (!token) return;
  let el = document.querySelector('meta[name="google-site-verification"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', 'google-site-verification');
    document.head.appendChild(el);
  }
  el.setAttribute('content', token);
}

export function initializeGa4IfPermitted(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const measurementId = getGa4MeasurementId();
  if (!measurementId) return false;
  if (getStoredConsent() !== 'accepted') return false;

  if (!gaLoaded) {
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      anonymize_ip: true,
      send_page_view: false,
    });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.ilcIntegration = 'ga4';
    document.head.appendChild(script);
  }
  return true;
}

export function trackPageViewIfPermitted(pathname: string, title?: string): void {
  const measurementId = getGa4MeasurementId();
  if (!measurementId || getStoredConsent() !== 'accepted') return;
  if (!initializeGa4IfPermitted()) return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_path: pathname,
      page_title: title || document.title,
    });
  }
}

export function initializeAdSenseIfPermitted(pathname: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const clientId = getAdSenseClientId();
  if (!clientId) return false;
  if (isAdRestrictedRoute(pathname)) return false;

  const consent = getStoredConsent();
  if (consent === 'unset') return false;

  if (!adSenseLoaded) {
    adSenseLoaded = true;
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      clientId
    )}`;
    script.dataset.ilcIntegration = 'adsense';
    document.head.appendChild(script);
  }
  return true;
}
