const FAVORITES_KEY = 'captionflow_favorite_styles_v1';
const RECENTS_KEY = 'captionflow_recent_styles_v1';
const MAX_RECENTS = 10;

function readStringArray(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStringArray(key: string, items: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadFavoriteStyleIds(): string[] {
  return readStringArray(FAVORITES_KEY);
}

export function toggleFavoriteStyleId(styleId: string): string[] {
  const current = loadFavoriteStyleIds();
  const exists = current.includes(styleId);
  const next = exists ? current.filter((id) => id !== styleId) : [styleId, ...current];
  writeStringArray(FAVORITES_KEY, next);
  return next;
}

export function loadRecentStyleIds(): string[] {
  return readStringArray(RECENTS_KEY);
}

export function recordRecentStyleId(styleId: string): string[] {
  const current = loadRecentStyleIds().filter((id) => id !== styleId);
  const next = [styleId, ...current].slice(0, MAX_RECENTS);
  writeStringArray(RECENTS_KEY, next);
  return next;
}
