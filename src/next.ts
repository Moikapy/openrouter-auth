/**
 * Next.js server-side auth helpers.
 *
 * These require `next/headers` and only work in Server Components / Route Handlers.
 * Import from `@moikapy/openrouter-auth/next` to avoid bundling in client code.
 *
 * Supports key rotation: if a cookie was encrypted with a previous key,
 * it will be re-encrypted with the current key on read (transparent rotation).
 * Expired sessions return null (consumer should redirect to re-auth).
 */

import { cookies } from "next/headers";
import { encryptApiKey, decryptApiKey, SessionExpiredError } from "./crypto";
import { exchangeCode } from "./server-utils";
import {
  getCookieName,
  getCookieOptions,
  type OAuthConfig,
} from "./types";

/**
 * Get the decrypted API key from the user's encrypted cookie.
 * Returns null if not connected or session expired.
 *
 * If the cookie was encrypted with a previous key (during rotation),
 * it will be re-encrypted with the current key automatically.
 */
export async function getApiKeyFromCookie(config?: OAuthConfig): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(getCookieName(config));
    if (!cookie?.value) return null;

    const result = await decryptApiKey(cookie.value, config?.encryptKey, {
      previousKeys: config?.previousKeys,
      sessionMaxAge: config?.sessionMaxAge,
    });

    // Re-encrypt with current key if a previous key was used (key rotation)
    if (!result.isCurrentKey) {
      const reEncrypted = await encryptApiKey(result.apiKey, config?.encryptKey, {
        previousKeys: config?.previousKeys,
        sessionMaxAge: config?.sessionMaxAge,
      });
      const newCookieStore = await cookies();
      newCookieStore.set(getCookieName(config), reEncrypted, getCookieOptions(config));
    }

    return result.apiKey;
  } catch (err) {
    if (err instanceof SessionExpiredError) return null;
    return null;
  }
}

/**
 * Exchange an OAuth code for an API key, encrypt it, and store in a cookie.
 * Returns the encrypted cookie value.
 */
export async function exchangeCodeAndSetCookie(
  code: string,
  codeVerifier: string,
  config?: OAuthConfig
): Promise<string> {
  const apiKey = await exchangeCode(code, codeVerifier, config?.clientId);
  const encrypted = await encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge,
  });

  const cookieStore = await cookies();
  cookieStore.set(getCookieName(config), encrypted, getCookieOptions(config));

  return encrypted;
}

/**
 * Delete the auth cookie (disconnect).
 */
export async function deleteAuthCookie(config?: OAuthConfig): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(getCookieName(config));
}

// ── Ollama support ────────────────────────────────────────────────────────

const OLLAMA_COOKIE_NAME = "scholar_ollama";

/**
 * Get the decrypted Ollama API key from cookie.
 * Returns null if not set or expired.
 * Re-encrypts with current key on rotation.
 */
export async function getOllamaKeyFromCookie(config?: OAuthConfig): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(OLLAMA_COOKIE_NAME);
    if (!cookie?.value) return null;

    const result = await decryptApiKey(cookie.value, config?.encryptKey, {
      previousKeys: config?.previousKeys,
      sessionMaxAge: config?.sessionMaxAge,
    });

    // Re-encrypt with current key if rotated
    if (!result.isCurrentKey) {
      const reEncrypted = await encryptApiKey(result.apiKey, config?.encryptKey, {
        previousKeys: config?.previousKeys,
        sessionMaxAge: config?.sessionMaxAge,
      });
      const newCookieStore = await cookies();
      newCookieStore.set(OLLAMA_COOKIE_NAME, reEncrypted, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: config?.cookieMaxAge ?? getCookieOptions(config).maxAge,
      });
    }

    return result.apiKey;
  } catch (err) {
    if (err instanceof SessionExpiredError) return null;
    return null;
  }
}

/**
 * Encrypt and store an Ollama API key in a cookie.
 */
export async function setOllamaApiKey(apiKey: string, config?: OAuthConfig): Promise<void> {
  const encrypted = await encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge,
  });
  const cookieStore = await cookies();
  cookieStore.set(OLLAMA_COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: config?.cookieMaxAge ?? getCookieOptions(config).maxAge,
  });
}

/**
 * Delete the Ollama auth cookie.
 */
export async function deleteOllamaCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(OLLAMA_COOKIE_NAME);
}