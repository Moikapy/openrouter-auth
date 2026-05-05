/**
 * AES-256-GCM encryption for OpenRouter API keys.
 *
 * Works in browser, Node.js, and Cloudflare Workers via Web Crypto API.
 * Keys are encrypted and stored in httpOnly cookies.
 *
 * Key resolution order:
 *   1. Explicit `encryptKey` parameter
 *   2. Cloudflare Workers env (getRequestContext or global symbol)
 *   3. Node.js process.env.OPENROUTER_ENCRYPT_KEY
 */
/**
 * Encrypt an API key. Returns base64url-encoded iv + ciphertext + authTag.
 */
declare function encryptApiKey(apiKey: string, encryptKey?: string): Promise<string>;
/**
 * Decrypt an API key from the encrypted cookie value.
 */
declare function decryptApiKey(encrypted: string, encryptKey?: string): Promise<string>;

export { decryptApiKey, encryptApiKey };
