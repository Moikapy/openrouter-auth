import {
  getCookieName,
  getCookieOptions
} from "./chunk-UORV2ZEN.js";
import {
  SessionExpiredError,
  decryptApiKey,
  encryptApiKey
} from "./chunk-FGYDT7SK.js";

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
    throw new Error(`OpenRouter OAuth exchange failed: ${response.status}`);
  }
  const data = await response.json();
  if (!data.key) {
    throw new Error("OpenRouter OAuth exchange returned no key");
  }
  return data.key;
}

// src/next.ts
async function getApiKeyFromCookie(config) {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(getCookieName(config));
    if (!cookie?.value) return null;
    const result = await decryptApiKey(cookie.value, config?.encryptKey, {
      previousKeys: config?.previousKeys,
      sessionMaxAge: config?.sessionMaxAge
    });
    if (!result.isCurrentKey) {
      const reEncrypted = await encryptApiKey(result.apiKey, config?.encryptKey, {
        previousKeys: config?.previousKeys,
        sessionMaxAge: config?.sessionMaxAge
      });
      const newCookieStore = await cookies();
      newCookieStore.set(getCookieName(config), reEncrypted, getCookieOptions(config));
    }
    return result.apiKey;
  } catch (err) {
    if (err instanceof SessionExpiredError) return null;
    return null;
  }
}
async function exchangeCodeAndSetCookie(code, codeVerifier, config) {
  const apiKey = await exchangeCode(code, codeVerifier, config?.clientId);
  const encrypted = await encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge
  });
  const cookieStore = await cookies();
  cookieStore.set(getCookieName(config), encrypted, getCookieOptions(config));
  return encrypted;
}
async function deleteAuthCookie(config) {
  const cookieStore = await cookies();
  cookieStore.delete(getCookieName(config));
}
var OLLAMA_COOKIE_NAME = "scholar_ollama";
async function getOllamaKeyFromCookie(config) {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(OLLAMA_COOKIE_NAME);
    if (!cookie?.value) return null;
    const result = await decryptApiKey(cookie.value, config?.encryptKey, {
      previousKeys: config?.previousKeys,
      sessionMaxAge: config?.sessionMaxAge
    });
    if (!result.isCurrentKey) {
      const reEncrypted = await encryptApiKey(result.apiKey, config?.encryptKey, {
        previousKeys: config?.previousKeys,
        sessionMaxAge: config?.sessionMaxAge
      });
      const newCookieStore = await cookies();
      newCookieStore.set(OLLAMA_COOKIE_NAME, reEncrypted, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: config?.cookieMaxAge ?? getCookieOptions(config).maxAge
      });
    }
    return result.apiKey;
  } catch (err) {
    if (err instanceof SessionExpiredError) return null;
    return null;
  }
}
async function setOllamaApiKey(apiKey, config) {
  const encrypted = await encryptApiKey(apiKey, config?.encryptKey, {
    previousKeys: config?.previousKeys,
    sessionMaxAge: config?.sessionMaxAge
  });
  const cookieStore = await cookies();
  cookieStore.set(OLLAMA_COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: config?.cookieMaxAge ?? getCookieOptions(config).maxAge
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
