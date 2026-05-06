// src/types.ts
var DEFAULT_AUTH_URL = "https://openrouter.ai/auth";
var DEFAULT_COOKIE_NAME = "or_session";
var DEFAULT_COOKIE_PATH = "/";
var DEFAULT_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;
var DEFAULT_SESSION_MAX_AGE = 30 * 24 * 60 * 60;
function getCookieName(config) {
  return config?.cookieName ?? DEFAULT_COOKIE_NAME;
}
function getCookieOptions(config) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: config?.cookiePath ?? DEFAULT_COOKIE_PATH,
    maxAge: config?.cookieMaxAge ?? DEFAULT_COOKIE_MAX_AGE
  };
}

export {
  DEFAULT_AUTH_URL,
  DEFAULT_COOKIE_NAME,
  DEFAULT_COOKIE_PATH,
  DEFAULT_COOKIE_MAX_AGE,
  DEFAULT_SESSION_MAX_AGE,
  getCookieName,
  getCookieOptions
};
