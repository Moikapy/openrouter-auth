import { O as OAuthConfig } from './types-CaysRhIx.js';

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

/**
 * Get the decrypted API key from the user's encrypted cookie.
 * Returns null if not connected or session expired.
 *
 * If the cookie was encrypted with a previous key (during rotation),
 * it will be re-encrypted with the current key automatically.
 */
declare function getApiKeyFromCookie(config?: OAuthConfig): Promise<string | null>;
/**
 * Exchange an OAuth code for an API key, encrypt it, and store in a cookie.
 * Returns the encrypted cookie value.
 */
declare function exchangeCodeAndSetCookie(code: string, codeVerifier: string, config?: OAuthConfig): Promise<string>;
/**
 * Delete the auth cookie (disconnect).
 */
declare function deleteAuthCookie(config?: OAuthConfig): Promise<void>;
/**
 * Get the decrypted Ollama API key from cookie.
 * Returns null if not set or expired.
 * Re-encrypts with current key on rotation.
 */
declare function getOllamaKeyFromCookie(config?: OAuthConfig): Promise<string | null>;
/**
 * Encrypt and store an Ollama API key in a cookie.
 */
declare function setOllamaApiKey(apiKey: string, config?: OAuthConfig): Promise<void>;
/**
 * Delete the Ollama auth cookie.
 */
declare function deleteOllamaCookie(): Promise<void>;

export { deleteAuthCookie, deleteOllamaCookie, exchangeCodeAndSetCookie, getApiKeyFromCookie, getOllamaKeyFromCookie, setOllamaApiKey };
