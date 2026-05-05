import {
  getCookieName,
  getCookieOptions
} from "./chunk-2XD24PXO.js";
import {
  decryptApiKey,
  encryptApiKey
} from "./chunk-YV6AR5YK.js";

// src/next.ts
import { cookies } from "next/headers";

// src/server-utils.ts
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

// src/next.ts
async function getApiKeyFromCookie(config) {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(getCookieName(config));
    if (!cookie?.value) return null;
    return await decryptApiKey(cookie.value, config?.encryptKey);
  } catch {
    return null;
  }
}
async function exchangeCodeAndSetCookie(code, codeVerifier, config) {
  const apiKey = await exchangeCode(code, codeVerifier, config?.clientId);
  const encrypted = await encryptApiKey(apiKey, config?.encryptKey);
  const cookieStore = await cookies();
  cookieStore.set(getCookieName(config), encrypted, getCookieOptions(config));
  return encrypted;
}
async function deleteAuthCookie(config) {
  const cookieStore = await cookies();
  cookieStore.delete(getCookieName(config));
}
var OLLAMA_COOKIE_NAME = "scholar_ollama";
async function getOllamaKeyFromCookie(encryptKey) {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(OLLAMA_COOKIE_NAME);
    if (!cookie?.value) return null;
    return await decryptApiKey(cookie.value, encryptKey);
  } catch {
    return null;
  }
}
async function setOllamaApiKey(apiKey, encryptKey) {
  const encrypted = await encryptApiKey(apiKey, encryptKey);
  const cookieStore = await cookies();
  cookieStore.set(OLLAMA_COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });
}
async function deleteOllamaCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(OLLAMA_COOKIE_NAME);
}
export {
  deleteAuthCookie,
  deleteOllamaCookie,
  exchangeCodeAndSetCookie,
  getApiKeyFromCookie,
  getOllamaKeyFromCookie,
  setOllamaApiKey
};
