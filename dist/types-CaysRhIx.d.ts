/**
 * @moikapy/openrouter-auth — OAuth PKCE + AES-256-GCM encryption for OpenRouter.
 *
 * Framework-agnostic crypto/PKCE. Next.js server helpers in /next.
 * Works in browser, Node.js, and Cloudflare Workers (Web Crypto API).
 *
 * Supports key rotation and session expiry.
 */
interface OAuthConfig {
    /** OpenRouter auth URL (default: https://openrouter.ai/auth) */
    authUrl?: string;
    /** Callback URL (defaults to window.location.origin + callbackPath) */
    callbackUrl?: string;
    /** OpenRouter client ID (required for code exchange) */
    clientId?: string;
    /** Current encryption key (64 hex chars). Falls back to OPENROUTER_ENCRYPT_KEY env var. */
    encryptKey?: string;
    /** Previous keys for decryption during rotation. Falls back to OPENROUTER_ENCRYPT_KEY_PREVIOUS. */
    previousKeys?: string[];
    /** Session max age in seconds. Default: 30 days. Embedded in ciphertext and enforced on decrypt. */
    sessionMaxAge?: number;
    /** Cookie name for the encrypted API key */
    cookieName?: string;
    /** Cookie path */
    cookiePath?: string;
    /** Cookie maxAge in seconds (default: 30 days). Should match sessionMaxAge. */
    cookieMaxAge?: number;
}
interface OAuthResult {
    connected: boolean;
    error?: string;
}
interface AuthStatus {
    connected: boolean;
    model?: string;
}
declare const DEFAULT_AUTH_URL = "https://openrouter.ai/auth";
declare const DEFAULT_COOKIE_NAME = "or_session";
declare const DEFAULT_COOKIE_PATH = "/";
declare const DEFAULT_COOKIE_MAX_AGE: number;
declare const DEFAULT_SESSION_MAX_AGE: number;
declare function getCookieName(config?: OAuthConfig): string;
declare function getCookieOptions(config?: OAuthConfig): {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge: number;
};

export { type AuthStatus as A, DEFAULT_AUTH_URL as D, type OAuthConfig as O, DEFAULT_COOKIE_MAX_AGE as a, DEFAULT_COOKIE_NAME as b, DEFAULT_COOKIE_PATH as c, DEFAULT_SESSION_MAX_AGE as d, type OAuthResult as e, getCookieOptions as f, getCookieName as g };
