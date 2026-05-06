/**
 * Framework-agnostic server helpers.
 *
 * Use these when you're NOT on Next.js — Express, Hono, SvelteKit, etc.
 * For Next.js, use `@moikapy/openrouter-auth/next` instead.
 *
 * Supports key rotation and session expiry.
 */

import { encryptApiKey, decryptApiKey, SessionExpiredError } from "./crypto";

// ── Types ─────────────────────────────────────────────────────────────

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "strict" | "lax" | "none";
  path?: string;
  maxAge?: number;
  domain?: string;
}

export interface ServerConfig {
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

export const DEFAULT_SERVER_COOKIE_NAME = "or_session";

export const DEFAULT_SERVER_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 30 * 24 * 60 * 60, // 30 days
};

// ── Exchange ──────────────────────────────────────────────────────────

/**
 * Exchange an OAuth code for an OpenRouter API key.
 * Returns the plaintext key — you handle storage.
 */
export async function exchangeCode(
  code: string,
  codeVerifier: string,
  clientId?: string
): Promise<string> {
  const body: Record<string, string> = {
    code,
    code_verifier: codeVerifier,
    code_challenge_method: "S256",
  };
  if (clientId) body.client_id = clientId;

  const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    // Don't leak server response bodies — expose status only
    throw new Error(`OpenRouter OAuth exchange failed: ${response.status}`);
  }

  const data = (await response.json()) as { key?: string };
  if (!data.key) {
    throw new Error("OpenRouter OAuth exchange returned no key");
  }
  return data.key;
}

// ── Encrypt/decrypt helpers ───────────────────────────────────────────

/**
 * Encrypt an API key for cookie storage.
 * Returns the encrypted string — you handle setting the cookie.
 */
export async function encryptForCookie(apiKey: string, config?: ServerConfig): Promise<string> {
  return encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge,
  });
}

/**
 * Decrypt an API key from an encrypted cookie value.
 * Returns null if expired/invalid, or { apiKey, needsReEncrypt } if valid.
 */
export async function decryptFromCookie(
  encrypted: string,
  config?: ServerConfig
): Promise<{ apiKey: string; needsReEncrypt: boolean } | null> {
  try {
    const result = await decryptApiKey(encrypted, config?.encryptKey, {
      previousKeys: config?.previousKeys,
      sessionMaxAge: config?.sessionMaxAge,
    });

    return {
      apiKey: result.apiKey,
      needsReEncrypt: !result.isCurrentKey,
    };
  } catch (err) {
    if (err instanceof SessionExpiredError) return null;
    return null;
  }
}

// ── Full cookie value helpers ─────────────────────────────────────────

/**
 * Exchange an OAuth code and return the encrypted cookie value.
 * Handles: code exchange → encrypt → ready to set in cookie.
 */
export async function exchangeAndEncrypt(
  code: string,
  codeVerifier: string,
  config?: ServerConfig
): Promise<string> {
  const apiKey = await exchangeCode(code, codeVerifier, config?.clientId);
  return encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge,
  });
}

/**
 * Build cookie options merged with defaults.
 */
export function buildCookieOptions(overrides?: CookieOptions): CookieOptions {
  return { ...DEFAULT_SERVER_COOKIE_OPTIONS, ...overrides };
}