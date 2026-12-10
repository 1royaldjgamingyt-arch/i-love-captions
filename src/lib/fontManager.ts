import { BUILTIN_FONT_LIBRARY, findBuiltinFont } from '../data/fonts';
import {
  CaptionStyle,
  CaptionTextTransform,
  CustomFontRecord,
  FontLibraryItem,
  SupportedFontFormat,
} from '../types/caption';

export const FONT_DB_NAME = 'captionflow-fonts-v1';
const FONT_DB_VERSION = 1;
const FONT_STORE_NAME = 'custom_fonts';
const FONT_PREFS_KEY = 'captionflow_font_prefs_v1';

export const MAX_FONT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB safety limit for a single font binary
export const ACCEPTED_FONT_EXTENSIONS: SupportedFontFormat[] = ['ttf', 'otf', 'woff', 'woff2'];

export type FontAvailabilityStatus = 'loaded' | 'loading' | 'unavailable';

interface StoredCustomFontBinary extends Omit<CustomFontRecord, 'persisted'> {
  data: ArrayBuffer;
}

export interface FontPreferences {
  favorites: string[];
  recent: string[];
  lastTypography?: {
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    italic: boolean;
    uppercase: boolean;
    textTransform?: CaptionTextTransform;
    letterSpacing: number;
    lineHeight: number;
    alignment: CaptionStyle['alignment'];
  };
}

export interface FontValidationResult {
  valid: boolean;
  format?: SupportedFontFormat;
  error?: string;
}

export interface CustomFontUploadResult {
  record: CustomFontRecord;
  storageWarning?: string;
}

// Active in-memory FontFace handles & session-only custom records
const activeFontFaces = new Map<string, FontFace>();
const sessionCustomFonts = new Map<string, CustomFontRecord>();

/**
 * Extracts and validates the file extension against supported browser font formats.
 */
export function extractFontFormat(fileName: string): SupportedFontFormat | null {
  const match = fileName.trim().toLowerCase().match(/\.([a-z0-9]+)$/);
  if (!match) return null;
  const ext = match[1];
  if (ext === 'ttf' || ext === 'otf' || ext === 'woff' || ext === 'woff2') {
    return ext;
  }
  return null;
}

/**
 * Validates both file metadata and binary magic-byte headers for TTF, OTF, WOFF, and WOFF2
 * so corrupted, empty, or mislabeled files are rejected with clear messages before loading.
 */
export function validateFontFileBuffer(
  fileName: string,
  buffer: ArrayBuffer
): FontValidationResult {
  const format = extractFontFormat(fileName);
  if (!format) {
    return {
      valid: false,
      error: `Unsupported font format for "${fileName}". Please upload a .TTF, .OTF, .WOFF, or .WOFF2 font file.`,
    };
  }

  if (!buffer || buffer.byteLength < 12) {
    return {
      valid: false,
      error: `"${fileName}" is empty or too small to be a valid font file.`,
    };
  }

  if (buffer.byteLength > MAX_FONT_FILE_BYTES) {
    return {
      valid: false,
      error: `"${fileName}" exceeds the 25 MB single-font limit. Try a WOFF2 compressed version of this font.`,
    };
  }

  const view = new DataView(buffer);
  const sig = view.getUint32(0, false);

  const SIG_TTF_SFNT = 0x00010000;
  const SIG_TRUE = 0x74727565; // 'true'
  const SIG_TYP1 = 0x74797031; // 'typ1'
  const SIG_OTTO = 0x4f54544f; // 'OTTO'
  const SIG_TTCF = 0x74746366; // 'ttcf'
  const SIG_WOFF = 0x774f4646; // 'wOFF'
  const SIG_WOFF2 = 0x774f4632; // 'wOF2'

  let headerValid = false;
  if (format === 'ttf') {
    headerValid =
      sig === SIG_TTF_SFNT || sig === SIG_TRUE || sig === SIG_TYP1 || sig === SIG_OTTO || sig === SIG_TTCF;
  } else if (format === 'otf') {
    headerValid = sig === SIG_OTTO || sig === SIG_TTF_SFNT || sig === SIG_TTCF;
  } else if (format === 'woff') {
    headerValid = sig === SIG_WOFF;
  } else if (format === 'woff2') {
    headerValid = sig === SIG_WOFF2;
  }

  if (!headerValid) {
    return {
      valid: false,
      error: `"${fileName}" does not contain a valid ${format.toUpperCase()} font header. The file may be corrupted or renamed from another format.`,
    };
  }

  return { valid: true, format };
}

/**
 * Derives a clean, safe CSS/Canvas font family name from an uploaded filename and avoids collisions.
 */
export function deriveFontFamilyName(fileName: string, existingFamilies: string[]): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  let cleaned = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/["'`;\\<>[\]{}()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    cleaned = 'Custom Font';
  }
  if (cleaned.length > 44) {
    cleaned = cleaned.slice(0, 44).trim();
  }

  const taken = new Set(existingFamilies.map((f) => f.trim().toLowerCase()));
  if (!taken.has(cleaned.toLowerCase())) {
    return cleaned;
  }

  let suffix = 2;
  while (taken.has(`${cleaned} ${suffix}`.toLowerCase())) {
    suffix++;
  }
  return `${cleaned} ${suffix}`;
}

/**
 * Safely quotes any font family name for CSS and HTML5 Canvas 2D ctx.font declarations.
 */
export function quoteFontFamily(family: string): string {
  const safe = family.replace(/["\\]/g, '').trim();
  if (!safe) return 'sans-serif';
  return `"${safe}"`;
}

/**
 * Resolves the effective text case transform, staying backward-compatible with `uppercase: boolean`.
 */
export function resolveTextTransform(style: Pick<CaptionStyle, 'uppercase' | 'textTransform'>): CaptionTextTransform {
  if (style.textTransform === 'uppercase' || style.textTransform === 'lowercase' || style.textTransform === 'none') {
    return style.textTransform;
  }
  return style.uppercase ? 'uppercase' : 'none';
}

export function applyTextCase(
  text: string,
  style: Pick<CaptionStyle, 'uppercase' | 'textTransform'>
): string {
  const mode = resolveTextTransform(style);
  if (mode === 'uppercase') return text.toUpperCase();
  if (mode === 'lowercase') return text.toLowerCase();
  return text;
}

/**
 * Formats byte sizes nicely for UI display (e.g., 142 KB, 1.4 MB).
 */
export function formatFontFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------------------------------------------------------------------------
// IndexedDB storage for local custom font binaries (never uploaded anywhere)
// ---------------------------------------------------------------------------

function openFontDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(FONT_DB_NAME, FONT_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(FONT_STORE_NAME)) {
        db.createObjectStore(FONT_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local font storage.'));
  });
}

async function persistFontBinary(entry: StoredCustomFontBinary): Promise<{ persisted: boolean; warning?: string }> {
  try {
    const db = await openFontDB();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(FONT_STORE_NAME, 'readwrite');
        tx.objectStore(FONT_STORE_NAME).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to write font to local storage.'));
        tx.onabort = () => reject(tx.error ?? new Error('Local storage transaction aborted.'));
      });
      return { persisted: true };
    } finally {
      db.close();
    }
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
    return {
      persisted: false,
      warning: isQuota
        ? 'Font loaded for this session, but browser storage is full so it will not persist after reload. Remove unused fonts or projects to free space.'
        : 'Font loaded for this session only (browser private mode or restricted local storage prevented saving across reloads).',
    };
  }
}

async function readAllStoredFontBinaries(): Promise<StoredCustomFontBinary[]> {
  try {
    const db = await openFontDB();
    try {
      return await new Promise<StoredCustomFontBinary[]>((resolve, reject) => {
        const tx = db.transaction(FONT_STORE_NAME, 'readonly');
        const req = tx.objectStore(FONT_STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredCustomFontBinary[]) ?? []);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

async function deleteStoredFontBinary(id: string): Promise<void> {
  try {
    const db = await openFontDB();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(FONT_STORE_NAME, 'readwrite');
        tx.objectStore(FONT_STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // non-fatal
  }
}

// ---------------------------------------------------------------------------
// FontFace API loading & lifecycle
// ---------------------------------------------------------------------------

async function registerFontFaceBuffer(family: string, buffer: ArrayBuffer): Promise<FontFace> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    throw new Error('Your browser does not support the FontFace API required for local custom fonts.');
  }

  let face: FontFace;
  try {
    // Pass a clean ArrayBuffer copy so IndexedDB structured cloning never detaches the buffer
    face = new FontFace(family, buffer.slice(0));
    await face.load();
  } catch {
    throw new Error(
      `Could not parse "${family}". The font file appears corrupted or uses an unsupported internal table format.`
    );
  }

  document.fonts.add(face);
  return face;
}

/**
 * Validates, loads via the browser FontFace API, and locally persists a user-selected font file.
 * Zero bytes ever leave the user's device.
 */
export async function uploadCustomFontFile(file: File): Promise<CustomFontUploadResult> {
  const format = extractFontFormat(file.name);
  if (!format) {
    throw new Error(
      `Unsupported font file "${file.name}". Please choose a .TTF, .OTF, .WOFF, or .WOFF2 file.`
    );
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty (0 bytes).`);
  }
  if (file.size > MAX_FONT_FILE_BYTES) {
    throw new Error(`"${file.name}" is larger than 25 MB. Please upload a smaller font file.`);
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new Error(`Could not read "${file.name}" from your device.`);
  }

  const validation = validateFontFileBuffer(file.name, buffer);
  if (!validation.valid || !validation.format) {
    throw new Error(validation.error || `Invalid font file "${file.name}".`);
  }

  const existingFamilies = [
    ...BUILTIN_FONT_LIBRARY.map((f) => f.family),
    ...Array.from(sessionCustomFonts.values()).map((f) => f.family),
  ];
  const family = deriveFontFamilyName(file.name, existingFamilies);
  const id = `cfont_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  // Register via real FontFace API before persisting so corrupted binaries are never saved
  const face = await registerFontFaceBuffer(family, buffer);
  activeFontFaces.set(id, face);

  const uploadedAt = Date.now();
  const saveResult = await persistFontBinary({
    id,
    family,
    fileName: file.name,
    format: validation.format,
    sizeBytes: file.size,
    uploadedAt,
    data: buffer,
  });

  const record: CustomFontRecord = {
    id,
    family,
    fileName: file.name,
    format: validation.format,
    sizeBytes: file.size,
    uploadedAt,
    persisted: saveResult.persisted,
  };

  sessionCustomFonts.set(id, record);

  return {
    record,
    storageWarning: saveResult.warning,
  };
}

/**
 * Restores all locally saved custom fonts from IndexedDB into `document.fonts` on startup.
 */
export async function restoreSavedCustomFonts(): Promise<CustomFontRecord[]> {
  const stored = await readAllStoredFontBinaries();
  const restored: CustomFontRecord[] = [];

  for (const item of stored) {
    if (sessionCustomFonts.has(item.id) && activeFontFaces.has(item.id)) {
      restored.push(sessionCustomFonts.get(item.id)!);
      continue;
    }

    try {
      const face = await registerFontFaceBuffer(item.family, item.data);
      activeFontFaces.set(item.id, face);
      const record: CustomFontRecord = {
        id: item.id,
        family: item.family,
        fileName: item.fileName,
        format: item.format,
        sizeBytes: item.sizeBytes,
        uploadedAt: item.uploadedAt,
        persisted: true,
      };
      sessionCustomFonts.set(item.id, record);
      restored.push(record);
    } catch {
      // Remove corrupted entry from IndexedDB so it never breaks future restores
      void deleteStoredFontBinary(item.id);
    }
  }

  // Merge any session-only fonts already loaded in memory
  for (const rec of sessionCustomFonts.values()) {
    if (!restored.some((r) => r.id === rec.id)) {
      restored.push(rec);
    }
  }

  return restored.sort((a, b) => b.uploadedAt - a.uploadedAt);
}

/**
 * Unregisters a custom font from `document.fonts`, memory, and local IndexedDB storage.
 */
export async function removeCustomFont(id: string): Promise<CustomFontRecord[]> {
  const existingFace = activeFontFaces.get(id);
  if (existingFace && typeof document !== 'undefined' && document.fonts) {
    try {
      document.fonts.delete(existingFace);
    } catch {
      // ignore
    }
  }
  activeFontFaces.delete(id);
  sessionCustomFonts.delete(id);
  await deleteStoredFontBinary(id);

  return Array.from(sessionCustomFonts.values()).sort((a, b) => b.uploadedAt - a.uploadedAt);
}

export function getLoadedCustomFonts(): CustomFontRecord[] {
  return Array.from(sessionCustomFonts.values()).sort((a, b) => b.uploadedAt - a.uploadedAt);
}

export function customFontsToLibraryItems(records: CustomFontRecord[]): FontLibraryItem[] {
  return records.map((rec) => ({
    id: rec.id,
    family: rec.family,
    label: rec.family,
    category: 'Display',
    fallbackStack: 'sans-serif',
    previewWeight: 600,
    source: 'custom',
    format: rec.format,
    fileName: rec.fileName,
    sizeBytes: rec.sizeBytes,
    persisted: rec.persisted,
    tags: ['custom', 'uploaded', rec.format, rec.fileName.toLowerCase()],
  }));
}

// ---------------------------------------------------------------------------
// Runtime font availability & safe fallback resolution
// ---------------------------------------------------------------------------

/**
 * Synchronously checks whether a font family is genuinely loaded in the browser's FontFaceSet.
 */
export function isFontFamilyLoaded(family: string): boolean {
  const clean = family.trim();
  if (!clean) return false;

  // Custom fonts registered via FontFace API in this session are verified loaded
  for (const rec of sessionCustomFonts.values()) {
    if (rec.family.toLowerCase() === clean.toLowerCase() && activeFontFaces.has(rec.id)) {
      return true;
    }
  }

  if (typeof document === 'undefined' || !document.fonts) {
    return false;
  }

  const normalizedTarget = clean.toLowerCase();
  // Inspect FontFaceSet entries first (accurate even before a glyph is painted)
  for (const face of document.fonts) {
    const faceFamily = face.family.replace(/^['"]|['"]$/g, '').trim().toLowerCase();
    if (faceFamily === normalizedTarget && face.status === 'loaded') {
      return true;
    }
  }

  try {
    return document.fonts.check(`16px ${quoteFontFamily(clean)}`);
  } catch {
    return false;
  }
}

/**
 * Triggers real loading of a font family (at a given weight/italic) and resolves true iff actually loaded.
 */
export async function ensureFontLoaded(
  family: string,
  weight = 700,
  italic = false,
  timeoutMs = 2600
): Promise<boolean> {
  const clean = family.trim();
  if (!clean) return false;

  if (isFontFamilyLoaded(clean)) return true;

  if (typeof document === 'undefined' || !document.fonts) {
    return false;
  }

  const stylePrefix = italic ? 'italic ' : '';
  const query = `${stylePrefix}${weight} 24px ${quoteFontFamily(clean)}`;
  const fallbackQuery = `400 24px ${quoteFontFamily(clean)}`;

  try {
    const loadPromise = Promise.all([
      document.fonts.load(query, 'AaBbCc123'),
      document.fonts.load(fallbackQuery, 'AaBbCc123'),
    ]).then(([a, b]) => a.length > 0 || b.length > 0 || isFontFamilyLoaded(clean));

    const timed = await Promise.race([
      loadPromise,
      new Promise<boolean>((resolve) =>
        setTimeout(() => resolve(isFontFamilyLoaded(clean)), timeoutMs)
      ),
    ]);
    return timed;
  } catch {
    return isFontFamilyLoaded(clean);
  }
}

/**
 * Probes all built-in library fonts concurrently (in small batches to avoid starving main thread)
 * and returns a map of family -> FontAvailabilityStatus ('loaded' | 'unavailable').
 */
export async function probeLibraryFontAvailability(
  items: FontLibraryItem[] = BUILTIN_FONT_LIBRARY
): Promise<Record<string, FontAvailabilityStatus>> {
  const result: Record<string, FontAvailabilityStatus> = {};

  const batchSize = 6;
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const checks = await Promise.all(
      batch.map(async (item) => {
        const ok = await ensureFontLoaded(item.family, item.previewWeight, false, 2400);
        return { family: item.family, ok };
      })
    );
    for (const c of checks) {
      result[c.family] = c.ok ? 'loaded' : 'unavailable';
    }
  }

  return result;
}

/**
 * Builds a resilient CSS/Canvas font-family stack for the requested font.
 * If the font is missing (e.g. deleted custom font or offline webfont), gracefully falls back
 * to the nearest loaded library font or system sans-serif without crashing or blanking captions.
 */
export function resolveSafeFontStack(
  requestedFamily: string
): {
  stack: string;
  isMissing: boolean;
  fallbackLabel?: string;
} {
  const clean = requestedFamily.trim();
  const builtin = findBuiltinFont(clean);
  const fallback = builtin?.fallbackStack || 'sans-serif';

  if (typeof document === 'undefined' || !document.fonts) {
    return {
      stack: `${quoteFontFamily(clean || 'Plus Jakarta Sans')}, ${fallback}`,
      isMissing: false,
    };
  }

  if (clean && isFontFamilyLoaded(clean)) {
    return {
      stack: `${quoteFontFamily(clean)}, ${fallback}`,
      isMissing: false,
    };
  }

  // Pick the first actually loaded fallback so captions remain crisp
  const preferredFallbacks = ['Plus Jakarta Sans', 'DM Sans', 'Montserrat'];
  for (const candidate of preferredFallbacks) {
    if (isFontFamilyLoaded(candidate)) {
      return {
        stack: `${quoteFontFamily(clean || candidate)}, ${quoteFontFamily(candidate)}, ${fallback}`,
        isMissing: Boolean(clean),
        fallbackLabel: candidate,
      };
    }
  }

  return {
    stack: `${quoteFontFamily(clean || 'sans-serif')}, system-ui, -apple-system, ${fallback}`,
    isMissing: Boolean(clean),
    fallbackLabel: 'System Sans',
  };
}

// ---------------------------------------------------------------------------
// LocalStorage preferences (favorites, recent fonts, last typography)
// ---------------------------------------------------------------------------

const DEFAULT_PREFS: FontPreferences = {
  favorites: [],
  recent: [],
};

export function loadFontPreferences(): FontPreferences {
  try {
    const raw = localStorage.getItem(FONT_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<FontPreferences>;
    return {
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites.filter((x): x is string => typeof x === 'string')
        : [],
      recent: Array.isArray(parsed.recent)
        ? parsed.recent.filter((x): x is string => typeof x === 'string')
        : [],
      lastTypography: parsed.lastTypography,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveFontPreferences(prefs: FontPreferences): boolean {
  try {
    localStorage.setItem(FONT_PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    // Gracefully handle QuotaExceededError or private browsing storage restrictions
    return false;
  }
}

export function toggleFavoriteFont(family: string): FontPreferences {
  const prefs = loadFontPreferences();
  const exists = prefs.favorites.some((f) => f.toLowerCase() === family.toLowerCase());
  const nextFavorites = exists
    ? prefs.favorites.filter((f) => f.toLowerCase() !== family.toLowerCase())
    : [family, ...prefs.favorites].slice(0, 40);

  const next: FontPreferences = { ...prefs, favorites: nextFavorites };
  saveFontPreferences(next);
  return next;
}

export function recordRecentFont(family: string): FontPreferences {
  const prefs = loadFontPreferences();
  const filtered = prefs.recent.filter((f) => f.toLowerCase() !== family.toLowerCase());
  const next: FontPreferences = {
    ...prefs,
    recent: [family, ...filtered].slice(0, 12),
  };
  saveFontPreferences(next);
  return next;
}

export function saveLastTypographyPreference(style: CaptionStyle): boolean {
  const prefs = loadFontPreferences();
  const next: FontPreferences = {
    ...prefs,
    lastTypography: {
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      italic: style.italic,
      uppercase: style.uppercase,
      textTransform: resolveTextTransform(style),
      letterSpacing: style.letterSpacing,
      lineHeight: style.lineHeight,
      alignment: style.alignment,
    },
  };
  return saveFontPreferences(next);
}

export function removeFontFromPreferences(family: string): FontPreferences {
  const prefs = loadFontPreferences();
  const norm = family.toLowerCase();
  const next: FontPreferences = {
    ...prefs,
    favorites: prefs.favorites.filter((f) => f.toLowerCase() !== norm),
    recent: prefs.recent.filter((f) => f.toLowerCase() !== norm),
    lastTypography:
      prefs.lastTypography && prefs.lastTypography.fontFamily.toLowerCase() === norm
        ? undefined
        : prefs.lastTypography,
  };
  saveFontPreferences(next);
  return next;
}
