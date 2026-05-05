// src/crypto.ts
var ALGORITHM = "AES-GCM";
var IV_LENGTH = 12;
async function getEncryptionKey(encryptKey) {
  let secret = encryptKey;
  if (!secret) {
    try {
      const { getRequestContext } = await import("@cloudflare/next-on-pages");
      const ctx = getRequestContext();
      if (ctx?.env?.OPENROUTER_ENCRYPT_KEY) {
        secret = ctx.env.OPENROUTER_ENCRYPT_KEY;
      }
    } catch {
    }
  }
  if (!secret) {
    try {
      const cloudflareContextSymbol = /* @__PURE__ */ Symbol.for("__cloudflare-context__");
      const ctx = globalThis[cloudflareContextSymbol];
      if (ctx?.env?.OPENROUTER_ENCRYPT_KEY) {
        secret = ctx.env.OPENROUTER_ENCRYPT_KEY;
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
  const keyBytes = new Uint8Array(
    secret.match(/.{1,2}/g).map((byte) => parseInt(byte, 16))
  );
  return crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: ALGORITHM },
    false,
    ["encrypt", "decrypt"]
  );
}
async function encryptApiKey(apiKey, encryptKey) {
  const key = await getEncryptionKey(encryptKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(apiKey);
  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoded
  );
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return btoa(String.fromCharCode(...combined)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function decryptApiKey(encrypted, encryptKey) {
  const key = await getEncryptionKey(encryptKey);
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

export {
  encryptApiKey,
  decryptApiKey
};
