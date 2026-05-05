/**
 * OAuth PKCE flow for OpenRouter — client-side helpers.
 *
 * Works in any browser environment (Next.js, Vite, plain HTML).
 * Server-side exchange is in /server.
 */
/** Generate a random code_verifier string (43-128 chars, RFC 7636) */
declare function generateCodeVerifier(): string;
/** Generate S256 code_challenge from code_verifier */
declare function generateCodeChallenge(verifier: string): Promise<string>;
interface StartOAuthOptions {
    /** Full callback URL. Defaults to `${window.location.origin}/auth/callback` */
    callbackUrl?: string;
    /** OpenRouter auth URL. Defaults to https://openrouter.ai/auth */
    authUrl?: string;
}
/**
 * Initiate OAuth PKCE flow. Redirects the browser to OpenRouter.
 * Stores code_verifier in sessionStorage for the callback page.
 */
declare function startOAuth(options?: StartOAuthOptions): Promise<void>;
/** Get the stored code_verifier (for the callback page) */
declare function getCodeVerifier(): string | null;
/** Clean up OAuth state after the flow completes */
declare function clearOAuthState(): void;
/** Check if the user has an active OpenRouter session */
declare function isConnected(statusUrl?: string): Promise<boolean>;
/** Disconnect — clear the server-side encrypted cookie */
declare function disconnect(disconnectUrl?: string): Promise<void>;

export { type StartOAuthOptions, clearOAuthState, disconnect, generateCodeChallenge, generateCodeVerifier, getCodeVerifier, isConnected, startOAuth };
