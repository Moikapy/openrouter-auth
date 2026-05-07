/**
 * Shared server utilities — no framework dependencies.
 * Used by /next (Next.js) and /server (framework-agnostic).
 */

/**
 * Exchange an OAuth code for an OpenRouter API key.
 * Returns the plaintext key.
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