import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractMediaId, MEDIA_REF_PREFIX, safeExternalUrl } from '../utils/safeUrl';

const SITE_MEDIA_COLLECTION = 'siteMedia';
const MAX_DATA_URL_LENGTH = 480000; // Strictly below 500,000 rule limit (~360 KB binary)

const memoryCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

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
    memoryCache.set(safeId, dataUrl);
    return {
      ref: `${MEDIA_REF_PREFIX}${safeId}`,
      previewUrl: dataUrl,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSiteMediaUrl(mediaId: string): Promise<string | null> {
  if (memoryCache.has(mediaId)) {
    return memoryCache.get(mediaId) || null;
  }
  const existing = inFlight.get(mediaId);
  if (existing) return existing;

  const task = (async () => {
    try {
      const snap = await getDoc(doc(db, SITE_MEDIA_COLLECTION, mediaId));
      if (!snap.exists()) return null;
      const dataUrl = snap.data()?.dataUrl;
      if (typeof dataUrl === 'string' && /^data:image\/(jpeg|webp|png);base64,/i.test(dataUrl)) {
        memoryCache.set(mediaId, dataUrl);
        return dataUrl;
      }
      return null;
    } catch (err) {
      console.warn(`Gagal memuat media ${mediaId}:`, err);
      return null;
    } finally {
      inFlight.delete(mediaId);
    }
  })();

  inFlight.set(mediaId, task);
  return task;
}

export async function deleteSiteMedia(mediaRef?: string | null): Promise<void> {
  const mediaId = extractMediaId(mediaRef);
  if (!mediaId) return;
  const path = `${SITE_MEDIA_COLLECTION}/${mediaId}`;
  try {
    await deleteDoc(doc(db, SITE_MEDIA_COLLECTION, mediaId));
    memoryCache.delete(mediaId);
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
