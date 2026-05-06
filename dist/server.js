import {
  SessionExpiredError,
  decryptApiKey,
  encryptApiKey
} from "./chunk-FGYDT7SK.js";

// src/server.ts
var DEFAULT_SERVER_COOKIE_NAME = "or_session";
var DEFAULT_SERVER_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 30 * 24 * 60 * 60
  // 30 days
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
    throw new Error(`OpenRouter OAuth exchange failed: ${response.status}`);
  }
  const data = await response.json();
  if (!data.key) {
    throw new Error("OpenRouter OAuth exchange returned no key");
  }
  return data.key;
}
async function encryptForCookie(apiKey, config) {
  return encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge
  });
}
async function decryptFromCookie(encrypted, config) {
  try {
    const result = await decryptApiKey(encrypted, config?.encryptKey, {
      previousKeys: config?.previousKeys,
      sessionMaxAge: config?.sessionMaxAge
    });
    return {
      apiKey: result.apiKey,
      needsReEncrypt: !result.isCurrentKey
    };
  } catch (err) {
    if (err instanceof SessionExpiredError) return null;
    return null;
  }
}
async function exchangeAndEncrypt(code, codeVerifier, config) {
  const apiKey = await exchangeCode(code, codeVerifier, config?.clientId);
  return encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge
  });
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
