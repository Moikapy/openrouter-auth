/**
 * @moikapy/openrouter-auth
 *
 * OAuth PKCE + AES-256-GCM encryption for OpenRouter.
 * Framework-agnostic crypto/PKCE, Next.js server helpers in /server.
 */

export type { OAuthConfig, OAuthResult, AuthStatus } from "./types";
export {
  DEFAULT_AUTH_URL,
  DEFAULT_COOKIE_NAME,
  DEFAULT_COOKIE_PATH,
  DEFAULT_COOKIE_MAX_AGE,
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

export { encryptApiKey, decryptApiKey } from "./crypto";