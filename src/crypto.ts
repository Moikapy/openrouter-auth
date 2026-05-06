/**
 * AES-256-GCM encryption for OpenRouter API keys.
 *
 * Supports key rotation and session expiry.
 *
 * Encrypted format (v1):
 *   [0x01] [keyFingerprint:4] [timestamp:4] [iv:12] [ciphertext+authTag]
 *   - keyFingerprint: first 4 bytes of SHA-256(key), identifies which key was used
 *   - timestamp: uint32 seconds since epoch (expires 2106), for session expiry
 *   - iv: 12-byte random IV
 *   - ciphertext+authTag: AES-256-GCM output (auth tag appended by Web Crypto)
 *
 * Key resolution order:
 *   1. Explicit `encryptKey` parameter
 *   2. Cloudflare Workers env (getRequestContext or global symbol)
 *   3. Node.js process.env.OPENROUTER_ENCRYPT_KEY
 *
 * Previous keys (for rotation):
 *   1. Explicit `previousKeys` parameter
 *   2. OPENROUTER_ENCRYPT_KEY_PREVIOUS env var (comma-separated)
 */

const ALGORITHM = "AES-GCM";
const IV_LENGTH = 12; // 96 bits for GCM
const FORMAT_VERSION = 0x01;
const FINGERPRINT_LENGTH = 4;
const TIMESTAMP_LENGTH = 4; // uint32, good until 2106
const HEADER_LENGTH = 1 + FINGERPRINT_LENGTH + TIMESTAMP_LENGTH + IV_LENGTH; // 21 bytes

const DEFAULT_SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

// ── Errors ────────────────────────────────────────────────────────────

export class SessionExpiredError extends Error {
  readonly expiredAt: Date;
  readonly issuedAt: Date;
  constructor(issuedAt: Date, maxAge: number) {
    const expiredAt = new Date(issuedAt.getTime() + maxAge * 1000);
    super(`Session expired at ${expiredAt.toISOString()}`);
    this.name = "SessionExpiredError";
    this.expiredAt = expiredAt;
    this.issuedAt = issuedAt;
  }
}

// ── Key management ───────────────────────────────────────────────────

interface ResolvedKey {
  cryptoKey: CryptoKey;
  hex: string;
  fingerprint: Uint8Array;
}

const keyCache = new Map<string, CryptoKey>();

async function importKey(hex: string): Promise<CryptoKey> {
  const cached = keyCache.get(hex);
  if (cached) return cached;

  const keyBytes = new Uint8Array(
    hex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
  );
  if (keyBytes.length !== 32) {
    throw new Error(`Encryption key must be 64 hex chars (256-bit), got ${hex.length} chars`);
  }

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: ALGORITHM },
    false,
    ["encrypt", "decrypt"]
  );
  keyCache.set(hex, cryptoKey);
  return cryptoKey;
}

async function computeFingerprint(hex: string): Promise<Uint8Array> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(hex));
  return new Uint8Array(hash).subarray(0, FINGERPRINT_LENGTH);
}

/**
 * Resolve all available keys (current + previous) from config and env.
 */
async function resolveKeys(
  encryptKey?: string,
  previousKeys?: string[]
): Promise<{ current: ResolvedKey; all: ResolvedKey[] }> {
  const currentHex = await getEnvKey(encryptKey);
  const [currentCryptoKey, currentFingerprint] = await Promise.all([
    importKey(currentHex),
    computeFingerprint(currentHex),
  ]);
  const current: ResolvedKey = {
    cryptoKey: currentCryptoKey,
    hex: currentHex,
    fingerprint: currentFingerprint,
  };

  // Resolve previous keys
  const prevHexes = previousKeys?.length
    ? previousKeys
    : await getEnvPreviousKeys();

  const previous = await Promise.all(
    prevHexes.map(async (hex) => {
      const [cryptoKey, fingerprint] = await Promise.all([
        importKey(hex),
        computeFingerprint(hex),
      ]);
      return { cryptoKey, hex, fingerprint } as ResolvedKey;
    })
  );

  return { current, all: [current, ...previous] };
}

/**
 * Get the current encryption key from environment.
 */
async function getEnvKey(encryptKey?: string): Promise<string> {
  let secret: string | undefined = encryptKey;

  // Cloudflare Workers — try @cloudflare/next-on-pages first (OpenNext)
  if (!secret) {
    try {
      const { getRequestContext } = await import("@cloudflare/next-on-pages");
      const ctx = getRequestContext();
      const env = ctx?.env as Record<string, string | undefined> | undefined;
      if (env?.OPENROUTER_ENCRYPT_KEY) {
        secret = env.OPENROUTER_ENCRYPT_KEY;
      }
    } catch {
      // Not on Workers with OpenNext — fall through
    }
  }

  // Try global Cloudflare context (workers without OpenNext wrapper)
  if (!secret) {
    try {
      const cloudflareContextSymbol = Symbol.for("__cloudflare-context__");
      const ctx = (globalThis as any)[cloudflareContextSymbol];
      const env = ctx?.env as Record<string, string | undefined> | undefined;
      if (env?.OPENROUTER_ENCRYPT_KEY) {
        secret = env.OPENROUTER_ENCRYPT_KEY;
      }
    } catch {
      // Not in Workers
    }
  }

  // Fall back to Node.js env
  if (!secret) {
    secret = process.env.OPENROUTER_ENCRYPT_KEY;
  }

  if (!secret) {
    throw new Error(
      "OPENROUTER_ENCRYPT_KEY not found. Pass it explicitly or set via env var / wrangler secret."
    );
  }

  return secret;
}

/**
 * Get previous keys from env (for key rotation).
 */
async function getEnvPreviousKeys(): Promise<string[]> {
  let prev: string | undefined;

  // Try Cloudflare env
  try {
    const { getRequestContext } = await import("@cloudflare/next-on-pages");
    const ctx = getRequestContext();
    const env = ctx?.env as Record<string, string | undefined> | undefined;
    if (env?.OPENROUTER_ENCRYPT_KEY_PREVIOUS) {
      prev = env.OPENROUTER_ENCRYPT_KEY_PREVIOUS;
    }
  } catch {
    // fall through
  }

  if (!prev) {
    try {
      const cloudflareContextSymbol = Symbol.for("__cloudflare-context__");
      const ctx = (globalThis as any)[cloudflareContextSymbol];
      const env = ctx?.env as Record<string, string | undefined> | undefined;
      if (env?.OPENROUTER_ENCRYPT_KEY_PREVIOUS) {
        prev = env.OPENROUTER_ENCRYPT_KEY_PREVIOUS;
      }
    } catch {
      // fall through
    }
  }

  if (!prev) {
    prev = process.env.OPENROUTER_ENCRYPT_KEY_PREVIOUS;
  }

  if (!prev) return [];

  return prev.split(",").map((s) => s.trim()).filter(Boolean);
}

// ── Helpers ───────────────────────────────────────────────────────────

function encodeTimestamp(seconds: number): Uint8Array {
  const buf = new Uint8Array(TIMESTAMP_LENGTH);
  buf[0] = (seconds >>> 24) & 0xff;
  buf[1] = (seconds >>> 16) & 0xff;
  buf[2] = (seconds >>> 8) & 0xff;
  buf[3] = seconds & 0xff;
  return buf;
}

function decodeTimestamp(buf: Uint8Array): number {
  return (
    ((buf[0] << 24) | (buf[1] << 16) | (buf[2] << 8) | buf[3]) >>> 0
  );
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(encoded: string): Uint8Array {
  const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ── Encrypt ──────────────────────────────────────────────────────────

export interface EncryptOptions {
  /** Encryption key (64 hex chars). Falls back to OPENROUTER_ENCRYPT_KEY env var. */
  encryptKey?: string;
  /** Previous keys for decryption during rotation. Falls back to OPENROUTER_ENCRYPT_KEY_PREVIOUS. */
  previousKeys?: string[];
  /** Session max age in seconds. Default: 30 days. Embedded in ciphertext — enforced on decrypt. */
  sessionMaxAge?: number;
}

/**
 * Encrypt an API key. Returns base64url-encoded payload.
 *
 * Format: [0x01] [keyFingerprint:4] [timestamp:4] [iv:12] [ciphertext+authTag]
 */
export async function encryptApiKey(
  apiKey: string,
  encryptKey?: string,
  options?: EncryptOptions
): Promise<string> {
  const { current } = await resolveKeys(
    encryptKey ?? options?.encryptKey,
    options?.previousKeys
  );

  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const timestamp = encodeTimestamp(Math.floor(Date.now() / 1000));
  const encoded = new TextEncoder().encode(apiKey);

  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    current.cryptoKey,
    encoded
  );

  // Build header + payload
  const header = new Uint8Array(HEADER_LENGTH);
  header[0] = FORMAT_VERSION;
  header.set(current.fingerprint, 1);
  header.set(timestamp, 1 + FINGERPRINT_LENGTH);
  header.set(iv, 1 + FINGERPRINT_LENGTH + TIMESTAMP_LENGTH);

  // Combine: header + ciphertext (with auth tag appended by GCM)
  const combined = new Uint8Array(header.length + ciphertext.byteLength);
  combined.set(header);
  combined.set(new Uint8Array(ciphertext), header.length);

  return toBase64Url(combined);
}

// ── Decrypt ──────────────────────────────────────────────────────────

export interface DecryptResult {
  apiKey: string;
  /** Which key was used to decrypt (hex string) */
  keyUsed: string;
  /** Whether the current key was used (false = rotated, should re-encrypt) */
  isCurrentKey: boolean;
  /** When this session was created */
  issuedAt: Date;
}

/**
 * Decrypt an API key from the encrypted cookie value.
 * Throws SessionExpiredError if the embedded timestamp exceeds sessionMaxAge.
 * Returns DecryptResult with metadata for key rotation decisions.
 */
export async function decryptApiKey(
  encrypted: string,
  encryptKey?: string,
  options?: EncryptOptions
): Promise<DecryptResult> {
  const maxAge = options?.sessionMaxAge ?? DEFAULT_SESSION_MAX_AGE;
  const { current, all } = await resolveKeys(
    encryptKey ?? options?.encryptKey,
    options?.previousKeys
  );

  const combined = fromBase64Url(encrypted);

  // Validate minimum length
  const minLen = HEADER_LENGTH + 1; // header + at least 1 byte ciphertext
  if (combined.length < minLen) {
    throw new Error("Invalid encrypted value: too short");
  }

  const version = combined[0];
  if (version !== FORMAT_VERSION) {
    throw new Error(`Unsupported encrypted format version: ${version}`);
  }

  const fingerprint = combined.subarray(1, 1 + FINGERPRINT_LENGTH);
  const timestamp = decodeTimestamp(combined.subarray(1 + FINGERPRINT_LENGTH, 1 + FINGERPRINT_LENGTH + TIMESTAMP_LENGTH));
  const iv = combined.subarray(1 + FINGERPRINT_LENGTH + TIMESTAMP_LENGTH, HEADER_LENGTH);
  const ciphertext = combined.subarray(HEADER_LENGTH);

  // Check session expiry
  const issuedAt = new Date(timestamp * 1000);
  const now = Math.floor(Date.now() / 1000);
  if (timestamp + maxAge < now) {
    throw new SessionExpiredError(issuedAt, maxAge);
  }

  // Find the key matching the fingerprint
  let matchedKey: ResolvedKey | undefined;
  for (const key of all) {
    if (bytesEqual(key.fingerprint, fingerprint)) {
      matchedKey = key;
      break;
    }
  }

  if (!matchedKey) {
    throw new Error("No matching decryption key found. The encryption key may have been rotated and the old key removed.");
  }

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv: iv as BufferSource },
    matchedKey.cryptoKey,
    ciphertext.buffer as ArrayBuffer
  );

  return {
    apiKey: new TextDecoder().decode(decrypted),
    keyUsed: matchedKey.hex,
    isCurrentKey: matchedKey.hex === current.hex,
    issuedAt,
  };
}