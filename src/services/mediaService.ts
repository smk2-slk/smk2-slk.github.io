import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractMediaId, MEDIA_REF_PREFIX, safeExternalUrl } from '../utils/safeUrl';

const SITE_MEDIA_COLLECTION = 'siteMedia';
const MAX_DATA_URL_LENGTH = 480000; // Strictly below 500,000 rule limit (~360 KB binary)
const DATA_URL_REGEX = /^data:image\/(jpeg|webp|png);base64,/i;

const FIRESTORE_MEDIA_REST_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  firebaseConfig.projectId
)}/databases/${encodeURIComponent(
  firebaseConfig.firestoreDatabaseId
)}/documents/${SITE_MEDIA_COLLECTION}`;

const IDB_NAME = 'smk2_media_cache_v1';
const IDB_STORE = 'images';
const IDB_VERSION = 1;
const IDB_TIMEOUT_MS = 600;
const REST_FETCH_TIMEOUT_MS = 10000;
const SDK_FETCH_TIMEOUT_MS = 8000;
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h fallback when version is unknown

interface CachedMediaRecord {
  id: string;
  dataUrl: string;
  savedAt: number;
  version?: number;
}

const memoryCache = new Map<string, string>();
const memoryMeta = new Map<string, { savedAt: number; version?: number }>();
const inFlight = new Map<string, Promise<string | null>>();
const revalidatedThisSession = new Set<string>();
let idbPromise: Promise<IDBDatabase | null> | null = null;
let idbDisabled = false;

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise.then(
      (value) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(value);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(fallback);
        }
      }
    );
  });
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (idbDisabled || typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (idbPromise) return idbPromise;

  const rawOpen = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const dbInstance = req.result;
        if (!dbInstance.objectStoreNames.contains(IDB_STORE)) {
          dbInstance.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        idbDisabled = true;
        resolve(null);
      };
      req.onblocked = () => {
        idbDisabled = true;
        resolve(null);
      };
    } catch {
      idbDisabled = true;
      resolve(null);
    }
  });

  idbPromise = withTimeout(rawOpen, IDB_TIMEOUT_MS, null).then((dbInstance) => {
    if (!dbInstance) {
      idbDisabled = true;
    }
    return dbInstance;
  });

  return idbPromise;
}

async function idbGetMedia(mediaId: string): Promise<CachedMediaRecord | null> {
  if (idbDisabled) return null;
  const dbInstance = await openMediaDb();
  if (!dbInstance || idbDisabled) return null;

  const rawGet = new Promise<CachedMediaRecord | null>((resolve) => {
    try {
      const tx = dbInstance.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(mediaId);
      req.onsuccess = () => {
        const rec = req.result as CachedMediaRecord | undefined;
        if (rec && typeof rec.dataUrl === 'string' && DATA_URL_REGEX.test(rec.dataUrl)) {
          resolve(rec);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return withTimeout(rawGet, IDB_TIMEOUT_MS, null);
}

async function idbSetMedia(mediaId: string, dataUrl: string, version?: number): Promise<void> {
  if (idbDisabled) return;
  const dbInstance = await openMediaDb();
  if (!dbInstance || idbDisabled) return;

  const rawSet = new Promise<void>((resolve) => {
    try {
      const tx = dbInstance.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const rec: CachedMediaRecord = {
        id: mediaId,
        dataUrl,
        savedAt: Date.now(),
        ...(typeof version === 'number' && version > 0 ? { version } : {}),
      };
      store.put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  await withTimeout(rawSet, IDB_TIMEOUT_MS, undefined);
}

async function idbDeleteMedia(mediaId: string): Promise<void> {
  if (idbDisabled) return;
  const dbInstance = await openMediaDb();
  if (!dbInstance || idbDisabled) return;

  const rawDelete = new Promise<void>((resolve) => {
    try {
      const tx = dbInstance.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(mediaId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  await withTimeout(rawDelete, IDB_TIMEOUT_MS, undefined);
}

/**
 * Resizes and compresses an uploaded image file in the browser into a compact JPEG data URL
 * suitable for storing inside a dedicated /siteMedia/{mediaId} Firestore document.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 1280,
  maxHeight = 960
): Promise<{ dataUrl: string; contentType: 'image/jpeg' }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 15 MB sebelum dikompresi.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');

    const attempts: Array<{ w: number; h: number; q: number }> = [
      { w: width, h: height, q: 0.8 },
      { w: width, h: height, q: 0.65 },
      { w: Math.round(width * 0.8), h: Math.round(height * 0.8), q: 0.65 },
      { w: Math.round(width * 0.65), h: Math.round(height * 0.65), q: 0.6 },
    ];

    for (const attempt of attempts) {
      canvas.width = attempt.w;
      canvas.height = attempt.h;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, attempt.w, attempt.h);
      ctx.drawImage(img, 0, 0, attempt.w, attempt.h);
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.q);
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return { dataUrl, contentType: 'image/jpeg' };
      }
    }

    throw new Error('Gambar terlalu besar setelah dikompresi. Gunakan gambar beresolusi lebih kecil.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function sanitizeMediaId(rawId: string): string {
  const clean = rawId.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 80);
  return clean || `img-${Date.now()}`;
}

export async function uploadSiteMedia(
  mediaId: string,
  file: File
): Promise<{ ref: string; previewUrl: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');

  const safeId = sanitizeMediaId(mediaId);
  const { dataUrl, contentType } = await compressImageFile(file);
  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const path = `${SITE_MEDIA_COLLECTION}/${safeId}`;

  try {
    await setDoc(doc(db, SITE_MEDIA_COLLECTION, safeId), {
      id: safeId,
      contentType,
      dataUrl,
      updatedAt: serverTimestamp(),
      updatedBy,
    });
    const now = Date.now();
    memoryCache.set(safeId, dataUrl);
    memoryMeta.set(safeId, { savedAt: now, version: now });
    revalidatedThisSession.add(safeId);
    void idbSetMedia(safeId, dataUrl, now);
    return {
      ref: `${MEDIA_REF_PREFIX}${safeId}`,
      previewUrl: dataUrl,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function isCachedVersionFresh(
  mediaId: string,
  expectedVersion?: number | null
): boolean {
  const meta = memoryMeta.get(mediaId);
  if (!meta) return false;
  if (typeof expectedVersion === 'number' && expectedVersion > 0) {
    if (typeof meta.version === 'number' && meta.version >= expectedVersion) {
      return true;
    }
    return false;
  }
  return Date.now() - meta.savedAt < DEFAULT_CACHE_TTL_MS;
}

export function hasRevalidatedMedia(mediaId: string): boolean {
  return revalidatedThisSession.has(mediaId);
}

/**
 * Reads a cached data URL from memoryCache or IndexedDB (bounded timeout) without hitting the network.
 */
export async function readCachedSiteMedia(
  mediaId: string,
  expectedVersion?: number | null
): Promise<{ dataUrl: string; isFresh: boolean } | null> {
  const mem = memoryCache.get(mediaId);
  if (mem) {
    return {
      dataUrl: mem,
      isFresh: isCachedVersionFresh(mediaId, expectedVersion) || revalidatedThisSession.has(mediaId),
    };
  }
  if (idbDisabled) return null;
  const rec = await idbGetMedia(mediaId);
  if (rec) {
    memoryCache.set(mediaId, rec.dataUrl);
    memoryMeta.set(mediaId, { savedAt: rec.savedAt || Date.now(), version: rec.version });
    const fresh = isCachedVersionFresh(mediaId, expectedVersion);
    return { dataUrl: rec.dataUrl, isFresh: fresh };
  }
  return null;
}

interface MediaFetchResult {
  exists: boolean;
  dataUrl: string | null;
  networkFailed?: boolean;
}

async function fetchMediaDocViaRest(mediaId: string): Promise<MediaFetchResult> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), REST_FETCH_TIMEOUT_MS)
    : undefined;

  try {
    const res = await fetch(`${FIRESTORE_MEDIA_REST_BASE}/${encodeURIComponent(mediaId)}`, {
      method: 'GET',
      signal: controller?.signal,
    });

    if (res.status === 404) {
      return { exists: false, dataUrl: null };
    }
    if (!res.ok) {
      return { exists: true, dataUrl: null, networkFailed: true };
    }

    const json = (await res.json()) as {
      fields?: { dataUrl?: { stringValue?: string } };
    };
    const dataUrl = json?.fields?.dataUrl?.stringValue;
    if (typeof dataUrl === 'string' && DATA_URL_REGEX.test(dataUrl)) {
      return { exists: true, dataUrl };
    }
    return { exists: false, dataUrl: null };
  } catch {
    return { exists: true, dataUrl: null, networkFailed: true };
  } finally {
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
  }
}

async function fetchMediaDocViaSdk(mediaId: string): Promise<MediaFetchResult> {
  const fallback: MediaFetchResult = { exists: true, dataUrl: null, networkFailed: true };
  const task = (async (): Promise<MediaFetchResult> => {
    try {
      const snap = await getDoc(doc(db, SITE_MEDIA_COLLECTION, mediaId));
      if (!snap.exists()) {
        return { exists: false, dataUrl: null };
      }
      const dataUrl = snap.data()?.dataUrl;
      if (typeof dataUrl === 'string' && DATA_URL_REGEX.test(dataUrl)) {
        return { exists: true, dataUrl };
      }
      return { exists: false, dataUrl: null };
    } catch {
      return fallback;
    }
  })();

  return withTimeout(task, SDK_FETCH_TIMEOUT_MS, fallback);
}

async function fetchMediaDocResilient(mediaId: string): Promise<MediaFetchResult> {
  // Primary: direct HTTP/2 Firestore REST GET (avoids WebChannel queuing/stalls for 21 large base64 images)
  const restResult = await fetchMediaDocViaRest(mediaId);
  if (restResult.dataUrl || !restResult.exists) {
    return restResult;
  }

  // Fallback: timed Firestore SDK getDoc in case REST endpoint was blocked or transiently failed
  const sdkResult = await fetchMediaDocViaSdk(mediaId);
  if (sdkResult.dataUrl || !sdkResult.exists) {
    return sdkResult;
  }

  console.warn(`Gagal memuat media ${mediaId} dari REST maupun SDK.`);
  return { exists: true, dataUrl: null, networkFailed: true };
}

export async function fetchSiteMediaUrl(
  mediaId: string,
  options?: { forceRefresh?: boolean; version?: number | null }
): Promise<string | null> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const version =
    typeof options?.version === 'number' && options.version > 0 ? options.version : Date.now();
  if (!forceRefresh && memoryCache.has(mediaId) && revalidatedThisSession.has(mediaId)) {
    return memoryCache.get(mediaId) || null;
  }

  const flightKey = forceRefresh ? `refresh:${mediaId}` : mediaId;
  const existing = inFlight.get(flightKey);
  if (existing) return existing;

  const task = (async () => {
    try {
      const result = await fetchMediaDocResilient(mediaId);
      if (result.dataUrl) {
        const now = Date.now();
        memoryCache.set(mediaId, result.dataUrl);
        memoryMeta.set(mediaId, { savedAt: now, version });
        revalidatedThisSession.add(mediaId);
        void idbSetMedia(mediaId, result.dataUrl, version);
        return result.dataUrl;
      }
      if (!result.exists) {
        memoryCache.delete(mediaId);
        memoryMeta.delete(mediaId);
        revalidatedThisSession.add(mediaId);
        void idbDeleteMedia(mediaId);
        return null;
      }
      return memoryCache.get(mediaId) || null;
    } finally {
      inFlight.delete(flightKey);
    }
  })();

  inFlight.set(flightKey, task);
  return task;
}

export async function deleteSiteMedia(mediaRef?: string | null): Promise<void> {
  const mediaId = extractMediaId(mediaRef);
  if (!mediaId) return;
  const path = `${SITE_MEDIA_COLLECTION}/${mediaId}`;
  try {
    await deleteDoc(doc(db, SITE_MEDIA_COLLECTION, mediaId));
    memoryCache.delete(mediaId);
    memoryMeta.delete(mediaId);
    revalidatedThisSession.delete(mediaId);
    void idbDeleteMedia(mediaId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Resolves any image reference (empty, https:// URL, or media:<id>) synchronously if cached,
 * or returns fallback while fetching asynchronously.
 */
export function getCachedImageSrc(rawRef?: string | null, fallbackSrc = ''): string {
  const trimmed = (rawRef || '').trim();
  if (!trimmed) return fallbackSrc;
  const mediaId = extractMediaId(trimmed);
  if (mediaId) {
    return memoryCache.get(mediaId) || fallbackSrc;
  }
  return safeExternalUrl(trimmed) || fallbackSrc;
}
