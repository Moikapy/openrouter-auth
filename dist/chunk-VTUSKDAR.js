// src/pkce.ts
function arrayBufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function generateCodeVerifier() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function generateCodeChallenge(verifier) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return arrayBufferToBase64Url(hash);
}
var VERIFIER_KEY = "openrouter_oauth_verifier";
async function startOAuth(options) {
  const redirectUri = options?.callbackUrl ?? `${window.location.origin}/auth/callback`;
  const authEndpoint = options?.authUrl ?? "https://openrouter.ai/auth";
  const authUrl = new URL(authEndpoint);
  if (authUrl.protocol !== "https:" && authUrl.hostname !== "localhost" && authUrl.hostname !== "127.0.0.1") {
    throw new Error(`OAuth auth URL must use HTTPS: ${authEndpoint}`);
  }
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  sessionStorage.setItem(VERIFIER_KEY, codeVerifier);
  const params = new URLSearchParams({
    callback_url: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: "S256"
  });
  window.location.href = `${authEndpoint}?${params.toString()}`;
}
function getCodeVerifier() {
  try {
    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    if (!verifier) {
      throw new Error("No OAuth code_verifier found in session. The login flow may have expired \u2014 try connecting again.");
    }
    return verifier;
  } catch (e) {
    if (e instanceof Error && e.message.includes("No OAuth")) throw e;
    throw new Error("SessionStorage not available. OAuth requires a browser session.");
  }
}
function clearOAuthState() {
  try {
    sessionStorage.removeItem(VERIFIER_KEY);
  } catch {
  }
}
async function isConnected(statusUrl = "/api/v1/auth/status") {
  try {
    const res = await fetch(statusUrl, { credentials: "same-origin" });
    if (res.ok) {
      const data = await res.json();
      return data.connected === true;
    }
  } catch {
  }
  return false;
}
async function disconnect(disconnectUrl = "/api/v1/auth/disconnect") {
  try {
    await fetch(disconnectUrl, { method: "POST", credentials: "same-origin" });
  } catch {
  }
}

export {
  generateCodeVerifier,
  generateCodeChallenge,
  startOAuth,
  getCodeVerifier,
  clearOAuthState,
  isConnected,
  disconnect
};
