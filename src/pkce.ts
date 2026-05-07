/**
 * OAuth PKCE flow for OpenRouter — client-side helpers.
 *
 * Works in any browser environment (Next.js, Vite, plain HTML).
 * Server-side exchange is in /server.
 */

// ── Helpers ──────────────────────────────────────────────────────────

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Generate a random code_verifier string (43-128 chars, RFC 7636) */
export function generateCodeVerifier(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Generate S256 code_challenge from code_verifier */
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return arrayBufferToBase64Url(hash);
}

// ── PKCE flow ────────────────────────────────────────────────────────

const VERIFIER_KEY = "openrouter_oauth_verifier";

export interface StartOAuthOptions {
  /** Full callback URL. Defaults to `${window.location.origin}/auth/callback` */
  callbackUrl?: string;
  /** OpenRouter auth URL. Defaults to https://openrouter.ai/auth */
  authUrl?: string;
}

/**
 * Initiate OAuth PKCE flow. Redirects the browser to OpenRouter.
 * Stores code_verifier in sessionStorage for the callback page.
 */
export async function startOAuth(options?: StartOAuthOptions): Promise<void> {
  const redirectUri = options?.callbackUrl ?? `${window.location.origin}/auth/callback`;
  const authEndpoint = options?.authUrl ?? "https://openrouter.ai/auth";

  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  sessionStorage.setItem(VERIFIER_KEY, codeVerifier);

  const params = new URLSearchParams({
    callback_url: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  window.location.href = `${authEndpoint}?${params.toString()}`;
}

/** Get the stored code_verifier (for the callback page) */
export function getCodeVerifier(): string | null {
  try {
    return sessionStorage.getItem(VERIFIER_KEY);
  } catch {
    return null;
  }
}

/** Clean up OAuth state after the flow completes */
export function clearOAuthState(): void {
  try {
    sessionStorage.removeItem(VERIFIER_KEY);
  } catch {
    // Silently fail
  }
}

// ── Connection state ─────────────────────────────────────────────────

/** Check if the user has an active OpenRouter session */
export async function isConnected(statusUrl = "/api/v1/auth/status"): Promise<boolean> {
  try {
    const res = await fetch(statusUrl);
    if (res.ok) {
      const data = await res.json();
      return data.connected === true;
    }
  } catch {
    // Server unreachable
  }
  return false;
}

/** Disconnect — clear the server-side encrypted cookie */
export async function disconnect(disconnectUrl = "/api/v1/auth/disconnect"): Promise<void> {
  try {
    await fetch(disconnectUrl, { method: "POST" });
  } catch {
    // Best effort
  }
}