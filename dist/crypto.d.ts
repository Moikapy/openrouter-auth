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
declare class SessionExpiredError extends Error {
    readonly expiredAt: Date;
    readonly issuedAt: Date;
    constructor(issuedAt: Date, maxAge: number);
}
interface EncryptOptions {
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
declare function encryptApiKey(apiKey: string, encryptKey?: string, options?: EncryptOptions): Promise<string>;
interface DecryptResult {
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
declare function decryptApiKey(encrypted: string, encryptKey?: string, options?: EncryptOptions): Promise<DecryptResult>;

export { type DecryptResult, type EncryptOptions, SessionExpiredError, decryptApiKey, encryptApiKey };
