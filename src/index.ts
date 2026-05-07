/**
 * @moikapy/openrouter-auth — OAuth PKCE + AES-256-GCM encryption for OpenRouter.
 *
 * Framework-agnostic crypto/PKCE. Next.js server helpers in /next.
 * Works in browser, Node.js, and Cloudflare Workers (Web Crypto API).
 *
 * Supports key rotation and session expiry.
 */

export type { OAuthConfig, OAuthResult, AuthStatus } from "./types";
export {
  DEFAULT_AUTH_URL,
  DEFAULT_COOKIE_NAME,
  DEFAULT_COOKIE_PATH,
  DEFAULT_COOKIE_MAX_AGE,
  DEFAULT_SESSION_MAX_AGE,
  getCookieName,
  getCookieOptions,
} from "./types";

export {
  generateCodeVerifier,
  generateCodeChallenge,
  startOAuth,
  getCodeVerifier,
  clearOAuthState,
  isConnected,
  disconnect,
  type StartOAuthOptions,
} from "./pkce";

export { encryptApiKey, decryptApiKey, SessionExpiredError } from "./crypto";
export type { EncryptOptions, DecryptResult } from "./crypto";