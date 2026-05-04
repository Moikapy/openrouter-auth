/**
 * Next.js server-side auth helpers.
 *
 * These require `next/headers` and only work in Server Components / Route Handlers.
 * Import from `@moikapy/openrouter-auth/server` to avoid bundling in client code.
 */

import { cookies } from "next/headers";
import { encryptApiKey, decryptApiKey } from "./crypto";
import {
  getCookieName,
  getCookieOptions,
  type OAuthConfig,
} from "./types";

/**
 * Get the decrypted API key from the user's encrypted cookie.
 * Returns null if not connected.
 */
export async function getApiKeyFromCookie(config?: OAuthConfig): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(getCookieName(config));
    if (!cookie?.value) return null;
    return await decryptApiKey(cookie.value);
  } catch {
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
  // Exchange code for API key at OpenRouter
  const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      code_verifier: codeVerifier,
      code_challenge_method: "S256",
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter OAuth exchange failed: ${response.status} - ${error}`);
  }

  const { key } = (await response.json()) as { key: string };
  const encrypted = await encryptApiKey(key);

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
 * Returns null if not set.
 */
export async function getOllamaKeyFromCookie(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(OLLAMA_COOKIE_NAME);
    if (!cookie?.value) return null;
    return await decryptApiKey(cookie.value);
  } catch {
    return null;
  }
}

/**
 * Encrypt and store an Ollama API key in a cookie.
 */
export async function setOllamaApiKey(apiKey: string): Promise<void> {
  const encrypted = await encryptApiKey(apiKey);
  const cookieStore = await cookies();
  cookieStore.set(OLLAMA_COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 year
  });
}

/**
 * Delete the Ollama auth cookie.
 */
export async function deleteOllamaCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(OLLAMA_COOKIE_NAME);
}