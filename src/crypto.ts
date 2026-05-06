/**
 * AES-256-GCM encryption for OpenRouter API keys.
 *
 * Works in browser, Node.js, and Cloudflare Workers via Web Crypto API.
 * Keys are encrypted and stored in httpOnly cookies.
 *
 * Env var: OPENROUTER_ENCRYPT_KEY (64 hex chars = 256-bit key)
 */

const ALGORITHM = "AES-GCM";
const IV_LENGTH = 12; // 96 bits for GCM

/**
 * Get the encryption key from environment.
 * Tries Cloudflare Workers context first, then Node.js process.env.
 */
async function getEncryptionKey(): Promise<CryptoKey> {
  let secret: string | undefined;

  // Cloudflare Workers — try @cloudflare/next-on-pages first (OpenNext)
  try {
    const { getRequestContext } = await import("@cloudflare/next-on-pages");
    const ctx = getRequestContext();
    if (ctx?.env?.OPENROUTER_ENCRYPT_KEY) {
      secret = ctx.env.OPENROUTER_ENCRYPT_KEY;
    }
  } catch {
    // Not on Workers with OpenNext — fall through
  }

  // Try global Cloudflare context (workers without OpenNext wrapper)
  if (!secret) {
    try {
      const cloudflareContextSymbol = Symbol.for("__cloudflare-context__");
      const ctx = (globalThis as any)[cloudflareContextSymbol];
      if (ctx?.env?.OPENROUTER_ENCRYPT_KEY) {
        secret = ctx.env.OPENROUTER_ENCRYPT_KEY;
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
      "OPENROUTER_ENCRYPT_KEY not found. Set it via `wrangler secret put OPENROUTER_ENCRYPT_KEY` or .env"
    );
  }

  // Convert hex string to ArrayBuffer, then import as CryptoKey
  const keyBytes = new Uint8Array(
    secret.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
  );
  return crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: ALGORITHM },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypt an API key. Returns base64url-encoded iv + ciphertext + authTag.
 */
export async function encryptApiKey(apiKey: string): Promise<string> {
  const key = await getEncryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(apiKey);

  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoded
  );

  // Combine: iv (12 bytes) + ciphertext (with auth tag appended by GCM)
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return btoa(String.fromCharCode(...combined))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Decrypt an API key from the encrypted cookie value.
 */
export async function decryptApiKey(encrypted: string): Promise<string> {
  const key = await getEncryptionKey();

  // Decode base64url
  const binary = atob(encrypted.replace(/-/g, "+").replace(/_/g, "/"));
  const combined = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    combined[i] = binary.charCodeAt(i);
  }

  const iv = combined.subarray(0, IV_LENGTH);
  const ciphertext = combined.subarray(IV_LENGTH);

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}

/** Thrown when a session has expired or the encrypted data is invalid */
export class SessionExpiredError extends Error {
  constructor(message = "Session expired") {
    super(message);
    this.name = "SessionExpiredError";
  }
}