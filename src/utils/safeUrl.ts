/**
 * Validates that an external link uses an explicit safe web scheme (https: or http:).
 * Blocks javascript:, data:, and malformed URLs before rendering anchor href attributes.
 */
export function safeExternalUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export const MEDIA_REF_PREFIX = 'media:';
const MEDIA_ID_REGEX = /^[a-zA-Z0-9_\-]{1,80}$/;

export function isMediaRef(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(MEDIA_REF_PREFIX)) return false;
  const id = trimmed.slice(MEDIA_REF_PREFIX.length);
  return MEDIA_ID_REGEX.test(id);
}

export function extractMediaId(raw?: string | null): string | null {
  if (!isMediaRef(raw)) return null;
  return raw!.trim().slice(MEDIA_REF_PREFIX.length);
}

export function isSafeImageRefInput(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (isMediaRef(trimmed)) return true;
  return Boolean(safeExternalUrl(trimmed));
}
