/**
 * @moikapy/openrouter-auth — OAuth PKCE + AES-256-GCM encryption for OpenRouter.
 *
 * Framework-agnostic crypto/PKCE. Next.js server helpers are in /server.
 * Works in browser, Node.js, and Cloudflare Workers (Web Crypto API).
 */

// ── Types ────────────────────────────────────────────────────────────

export interface OAuthConfig {
  /** OpenRouter auth URL (default: https://openrouter.ai/auth) */
  authUrl?: string;
  /** Callback URL (defaults to window.location.origin + callbackPath) */
  callbackUrl?: string;
  /** Cookie name for the encrypted API key */
  cookieName?: string;
  /** Cookie path */
  cookiePath?: string;
  /** Cookie maxAge in seconds (default: 1 year) */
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
export const DEFAULT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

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