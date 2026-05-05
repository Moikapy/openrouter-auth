import {
  decryptApiKey,
  encryptApiKey
} from "./chunk-YV6AR5YK.js";

// src/server.ts
var DEFAULT_SERVER_COOKIE_NAME = "or_session";
var DEFAULT_SERVER_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 365
  // 1 year
};
async function exchangeCode(code, codeVerifier, clientId) {
  const body = {
    code,
    code_verifier: codeVerifier,
    code_challenge_method: "S256"
  };
  if (clientId) body.client_id = clientId;
  const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter OAuth exchange failed: ${response.status} - ${error}`);
  }
  const { key } = await response.json();
  return key;
}
async function encryptForCookie(apiKey, encryptKey) {
  return encryptApiKey(apiKey, encryptKey);
}
async function decryptFromCookie(encrypted, encryptKey) {
  return decryptApiKey(encrypted, encryptKey);
}
async function exchangeAndEncrypt(code, codeVerifier, config) {
  const apiKey = await exchangeCode(code, codeVerifier, config?.clientId);
  return encryptApiKey(apiKey, config?.encryptKey);
}
function buildCookieOptions(overrides) {
  return { ...DEFAULT_SERVER_COOKIE_OPTIONS, ...overrides };
}
export {
  DEFAULT_SERVER_COOKIE_NAME,
  DEFAULT_SERVER_COOKIE_OPTIONS,
  buildCookieOptions,
  decryptFromCookie,
  encryptForCookie,
  exchangeAndEncrypt,
  exchangeCode
};
