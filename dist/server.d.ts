/**
 * Framework-agnostic server helpers.
 *
 * Use these when you're NOT on Next.js — Express, Hono, SvelteKit, etc.
 * For Next.js, use `@moikapy/openrouter-auth/next` instead.
 *
 * Supports key rotation and session expiry.
 */
interface CookieOptions {
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: "strict" | "lax" | "none";
    path?: string;
    maxAge?: number;
    domain?: string;
}
interface ServerConfig {
    /** OpenRouter client ID (required for exchange) */
    clientId?: string;
    /** Current encryption key (64 hex chars). Falls back to OPENROUTER_ENCRYPT_KEY env var. */
    encryptKey?: string;
    /** Previous keys for decryption during rotation. Falls back to OPENROUTER_ENCRYPT_KEY_PREVIOUS. */
    previousKeys?: string[];
    /** Session max age in seconds. Default: 30 days. */
    sessionMaxAge?: number;
    /** Cookie name (default: "or_session") */
    cookieName?: string;
    /** Cookie options (default: httpOnly, secure, sameSite=lax, 30 days) */
    cookieOptions?: CookieOptions;
}
declare const DEFAULT_SERVER_COOKIE_NAME = "or_session";
declare const DEFAULT_SERVER_COOKIE_OPTIONS: CookieOptions;
/**
 * Exchange an OAuth code for an OpenRouter API key.
 * Returns the plaintext key — you handle storage.
 */
declare function exchangeCode(code: string, codeVerifier: string, clientId?: string): Promise<string>;
/**
 * Encrypt an API key for cookie storage.
 * Returns the encrypted string — you handle setting the cookie.
 */
declare function encryptForCookie(apiKey: string, config?: ServerConfig): Promise<string>;
/**
 * Decrypt an API key from an encrypted cookie value.
 * Returns null if expired/invalid, or { apiKey, needsReEncrypt } if valid.
 */
declare function decryptFromCookie(encrypted: string, config?: ServerConfig): Promise<{
    apiKey: string;
    needsReEncrypt: boolean;
} | null>;
/**
 * Exchange an OAuth code and return the encrypted cookie value.
 * Handles: code exchange → encrypt → ready to set in cookie.
 */
declare function exchangeAndEncrypt(code: string, codeVerifier: string, config?: ServerConfig): Promise<string>;
/**
 * Build cookie options merged with defaults.
 */
declare function buildCookieOptions(overrides?: CookieOptions): CookieOptions;

export { type CookieOptions, DEFAULT_SERVER_COOKIE_NAME, DEFAULT_SERVER_COOKIE_OPTIONS, type ServerConfig, buildCookieOptions, decryptFromCookie, encryptForCookie, exchangeAndEncrypt, exchangeCode };
