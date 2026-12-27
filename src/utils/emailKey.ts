/**
 * Normalizes an email address for allowlist lookup and storage.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Validates basic email syntax before saving to the allowlist.
 */
export function isValidEmailAddress(email: string): boolean {
  const clean = normalizeEmail(email);
  return (
    clean.length >= 5 &&
    clean.length <= 200 &&
    /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(clean)
  );
}

/**
 * Produces the deterministic lowercase 64-character SHA-256 hex key used as the
 * Firestore document ID in `/allowedEmails/{emailKey}`. Matches Firestore Rules:
 * `hashing.sha256(email.lower().toUtf8()).toHexString().lower()`.
 */
export async function hashEmailKey(email: string): Promise<string> {
  const clean = normalizeEmail(email);
  const data = new TextEncoder().encode(clean);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidPasswordInput(password: string): boolean {
  return password.length >= 6 && password.length <= 128;
}

/**
 * Generates a salted SHA-256 hash formatted as `saltHex(32):hashHex(64)`.
 * Plaintext passwords are never stored in source code or Firestore.
 */
export async function hashPasswordSalted(password: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const data = new TextEncoder().encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hashHex = bytesToHex(new Uint8Array(digest));
  return `${saltHex}:${hashHex}`;
}

/**
 * Verifies a password against a stored `saltHex:hashHex` string.
 */
export async function verifyPasswordSalted(
  password: string,
  stored?: string | null
): Promise<boolean> {
  if (!stored || !password) return false;
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, expectedHash] = parts;
  if (!/^[a-f0-9]{32}$/.test(saltHex) || !/^[a-f0-9]{64}$/.test(expectedHash)) {
    return false;
  }
  const data = new TextEncoder().encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const actualHash = bytesToHex(new Uint8Array(digest));
  return timingSafeEqualHex(actualHash, expectedHash);
}

