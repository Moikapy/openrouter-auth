// src/crypto.ts
var ALGORITHM = "AES-GCM";
var IV_LENGTH = 12;
var FORMAT_VERSION = 1;
var FINGERPRINT_LENGTH = 4;
var TIMESTAMP_LENGTH = 4;
var HEADER_LENGTH = 1 + FINGERPRINT_LENGTH + TIMESTAMP_LENGTH + IV_LENGTH;
var DEFAULT_SESSION_MAX_AGE = 30 * 24 * 60 * 60;
var SessionExpiredError = class extends Error {
  expiredAt;
  issuedAt;
  constructor(issuedAt, maxAge) {
    const expiredAt = new Date(issuedAt.getTime() + maxAge * 1e3);
    super(`Session expired at ${expiredAt.toISOString()}`);
    this.name = "SessionExpiredError";
    this.expiredAt = expiredAt;
    this.issuedAt = issuedAt;
  }
};
var keyCache = /* @__PURE__ */ new Map();
async function importKey(hex) {
  const cached = keyCache.get(hex);
  if (cached) return cached;
  const keyBytes = new Uint8Array(
    hex.match(/.{1,2}/g).map((byte) => parseInt(byte, 16))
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
async function computeFingerprint(hex) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(hex));
  return new Uint8Array(hash).subarray(0, FINGERPRINT_LENGTH);
}
async function resolveKeys(encryptKey, previousKeys) {
  const currentHex = await getEnvKey(encryptKey);
  const [currentCryptoKey, currentFingerprint] = await Promise.all([
    importKey(currentHex),
    computeFingerprint(currentHex)
  ]);
  const current = {
    cryptoKey: currentCryptoKey,
    hex: currentHex,
    fingerprint: currentFingerprint
  };
  const prevHexes = previousKeys?.length ? previousKeys : await getEnvPreviousKeys();
  const previous = await Promise.all(
    prevHexes.map(async (hex) => {
      const [cryptoKey, fingerprint] = await Promise.all([
        importKey(hex),
        computeFingerprint(hex)
      ]);
      return { cryptoKey, hex, fingerprint };
    })
  );
  return { current, all: [current, ...previous] };
}
async function getEnvKey(encryptKey) {
  let secret = encryptKey;
  if (!secret) {
    try {
      const { getRequestContext } = await import("@cloudflare/next-on-pages");
      const ctx = getRequestContext();
      const env = ctx?.env;
      if (env?.OPENROUTER_ENCRYPT_KEY) {
        secret = env.OPENROUTER_ENCRYPT_KEY;
      }
    } catch {
    }
  }
  if (!secret) {
    try {
      const cloudflareContextSymbol = /* @__PURE__ */ Symbol.for("__cloudflare-context__");
      const ctx = globalThis[cloudflareContextSymbol];
      const env = ctx?.env;
      if (env?.OPENROUTER_ENCRYPT_KEY) {
        secret = env.OPENROUTER_ENCRYPT_KEY;
      }
    } catch {
    }
  }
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
async function getEnvPreviousKeys() {
  let prev;
  try {
    const { getRequestContext } = await import("@cloudflare/next-on-pages");
    const ctx = getRequestContext();
    const env = ctx?.env;
    if (env?.OPENROUTER_ENCRYPT_KEY_PREVIOUS) {
      prev = env.OPENROUTER_ENCRYPT_KEY_PREVIOUS;
    }
  } catch {
  }
  if (!prev) {
    try {
      const cloudflareContextSymbol = /* @__PURE__ */ Symbol.for("__cloudflare-context__");
      const ctx = globalThis[cloudflareContextSymbol];
      const env = ctx?.env;
      if (env?.OPENROUTER_ENCRYPT_KEY_PREVIOUS) {
        prev = env.OPENROUTER_ENCRYPT_KEY_PREVIOUS;
      }
    } catch {
    }
  }
  if (!prev) {
    prev = process.env.OPENROUTER_ENCRYPT_KEY_PREVIOUS;
  }
  if (!prev) return [];
  return prev.split(",").map((s) => s.trim()).filter(Boolean);
}
function encodeTimestamp(seconds) {
  const buf = new Uint8Array(TIMESTAMP_LENGTH);
  buf[0] = seconds >>> 24 & 255;
  buf[1] = seconds >>> 16 & 255;
  buf[2] = seconds >>> 8 & 255;
  buf[3] = seconds & 255;
  return buf;
}
function decodeTimestamp(buf) {
  return (buf[0] << 24 | buf[1] << 16 | buf[2] << 8 | buf[3]) >>> 0;
}
function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
function toBase64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(encoded) {
  const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
async function encryptApiKey(apiKey, encryptKey, options) {
  const { current } = await resolveKeys(
    encryptKey ?? options?.encryptKey,
    options?.previousKeys
  );
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const timestamp = encodeTimestamp(Math.floor(Date.now() / 1e3));
  const encoded = new TextEncoder().encode(apiKey);
  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    current.cryptoKey,
    encoded
  );
  const header = new Uint8Array(HEADER_LENGTH);
  header[0] = FORMAT_VERSION;
  header.set(current.fingerprint, 1);
  header.set(timestamp, 1 + FINGERPRINT_LENGTH);
  header.set(iv, 1 + FINGERPRINT_LENGTH + TIMESTAMP_LENGTH);
  const combined = new Uint8Array(header.length + ciphertext.byteLength);
  combined.set(header);
  combined.set(new Uint8Array(ciphertext), header.length);
  return toBase64Url(combined);
}
async function decryptApiKey(encrypted, encryptKey, options) {
  const maxAge = options?.sessionMaxAge ?? DEFAULT_SESSION_MAX_AGE;
  const { current, all } = await resolveKeys(
    encryptKey ?? options?.encryptKey,
    options?.previousKeys
  );
  const combined = fromBase64Url(encrypted);
  const minLen = HEADER_LENGTH + 1;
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
  const issuedAt = new Date(timestamp * 1e3);
  const now = Math.floor(Date.now() / 1e3);
  if (timestamp + maxAge < now) {
    throw new SessionExpiredError(issuedAt, maxAge);
  }
  let matchedKey;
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
    { name: ALGORITHM, iv },
    matchedKey.cryptoKey,
    ciphertext.buffer
  );
  return {
    apiKey: new TextDecoder().decode(decrypted),
    keyUsed: matchedKey.hex,
    isCurrentKey: matchedKey.hex === current.hex,
    issuedAt
  };
}

export {
  SessionExpiredError,
  encryptApiKey,
  decryptApiKey
};
