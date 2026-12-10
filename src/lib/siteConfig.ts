export const DEFAULT_PRODUCTION_SITE_URL = 'https://captionflow.app';

/**
 * Validates and normalizes a production canonical site URL.
 * Explicitly rejects localhost, loopback IPs, and temporary preview URLs so canonical tags
 * and sitemaps always point to a valid production HTTPS domain.
 */
export function normalizeProductionSiteUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return DEFAULT_PRODUCTION_SITE_URL;
  }

  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_PRODUCTION_SITE_URL;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isNonProd =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.run.app') ||
      host.includes('ais-dev-') ||
      host.includes('ais-pre-');

    if (isNonProd || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      return DEFAULT_PRODUCTION_SITE_URL;
    }

    return `https://${parsed.host}`;
  } catch {
    return DEFAULT_PRODUCTION_SITE_URL;
  }
}

export function getProductionSiteUrl(): string {
  const viteEnv =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL
      : undefined;

  return normalizeProductionSiteUrl(viteEnv);
}

export function buildCanonicalUrl(path: string, baseUrl?: string): string {
  const origin = normalizeProductionSiteUrl(baseUrl ?? getProductionSiteUrl());
  const cleanPath = path === '/' ? '/' : `/${path.replace(/^\/+|\/+$/g, '')}`;
  return `${origin}${cleanPath}`;
}
