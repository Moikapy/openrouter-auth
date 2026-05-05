import { O as OAuthConfig } from './types-BhsO0S3H.js';

/**
 * Next.js server-side auth helpers.
 *
 * These require `next/headers` and only work in Server Components / Route Handlers.
 * Import from `@moikapy/openrouter-auth/next` to avoid bundling in client code.
 */

/**
 * Get the decrypted API key from the user's encrypted cookie.
 * Returns null if not connected.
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
 * Returns null if not set.
 */
declare function getOllamaKeyFromCookie(encryptKey?: string): Promise<string | null>;
/**
 * Encrypt and store an Ollama API key in a cookie.
 */
declare function setOllamaApiKey(apiKey: string, encryptKey?: string): Promise<void>;
/**
 * Delete the Ollama auth cookie.
 */
declare function deleteOllamaCookie(): Promise<void>;

export { deleteAuthCookie, deleteOllamaCookie, exchangeCodeAndSetCookie, getApiKeyFromCookie, getOllamaKeyFromCookie, setOllamaApiKey };
