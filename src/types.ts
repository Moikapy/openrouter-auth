/**
 * @moikapy/openrouter-auth — OAuth PKCE + AES-256-GCM encryption for OpenRouter.
 *
 * Framework-agnostic crypto/PKCE. Next.js server helpers in /next.
 * Works in browser, Node.js, and Cloudflare Workers (Web Crypto API).
 *
 * Supports key rotation and session expiry.
 */

// ── Types ────────────────────────────────────────────────────────────

export interface OAuthConfig {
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

export interface OAuthResult {
  connected: boolean;
  error?: string;
}

export interface AuthStatus {
  connected: boolean;
  model?: string;
}

// ── Constants ────────────────────────────────────────────────────────

export const DEFAULT_AUTH_URL = "https://openrouter.ai/auth";
export const DEFAULT_COOKIE_NAME = "or_session";
export const DEFAULT_COOKIE_PATH = "/";
export const DEFAULT_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // 30 days
export const DEFAULT_SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

export function getCookieName(config?: OAuthConfig): string {
  return config?.cookieName ?? DEFAULT_COOKIE_NAME;
}

export function getCookieOptions(config?: OAuthConfig) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: config?.cookiePath ?? DEFAULT_COOKIE_PATH,
    maxAge: config?.cookieMaxAge ?? DEFAULT_COOKIE_MAX_AGE,
  };
}