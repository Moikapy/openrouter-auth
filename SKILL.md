---
name: openrouter-auth
description: |
  Integrate OpenRouter OAuth PKCE authentication into any JavaScript/TypeScript app.
  Use whenever adding "Login with OpenRouter", OpenRouter API key management, or OAuth PKCE flows
  for OpenRouter. Covers client-side redirect, server-side code exchange, encrypted cookie storage
  with key rotation and session expiry, and decryption for API calls. Triggers on "openrouter auth",
  "openrouter login", "openrouter oauth", "openrouter connect", "openrouter API key",
  "PKCE for openrouter", or any OpenRouter authentication/integration question — even if the user
  doesn't explicitly say "openrouter" but mentions needing OAuth PKCE with encrypted API key
  storage for an LLM provider.
---

# OpenRouter Auth — OAuth PKCE + Encrypted API Key Storage

Integrate OpenRouter authentication using `@moikapy/openrouter-auth`. Handles the full flow: browser redirect → code exchange → encrypted API key in httpOnly cookie → decrypt on demand.

## Package Exports

| Import | Runtime | Purpose |
|---|---|---|
| `/react` | React browser | `<OpenRouterConnect>` + `<OpenRouterCallback>` drop-in UI components |
| `/pkce` | Browser | Start OAuth flow, check connection, disconnect |
| `/server` | Any server | Framework-agnostic exchange + encrypt/decrypt helpers |
| `/next` | Next.js server | Drop-in helpers using `next/headers` cookies |
| `/crypto` | Anywhere | Low-level AES-256-GCM encrypt/decrypt with key rotation |

## Installation

```bash
bun add @moikapy/openrouter-auth
```

## Prerequisites

1. **OpenRouter OAuth app** — register at openrouter.ai to get a `client_id`
2. **Encryption key** — generate: `openssl rand -hex 32`
3. **Environment** — set `OPENROUTER_ENCRYPT_KEY` or pass it explicitly to each function

## React Components (quickest path)

### OpenRouterConnect

Drop-in button — checks connection on mount, shows Connect/Disconnect, handles OAuth redirect.

```tsx
import { OpenRouterConnect, OpenRouterCallback } from "@moikapy/openrouter-auth/react";

// Simplest — default UI
<OpenRouterConnect />

// With callbacks
<OpenRouterConnect
  onConnected={() => console.log("connected!")}
  onDisconnected={() => console.log("disconnected")}
/>

// Custom labels
<OpenRouterConnect labels={{ connect: "Link OpenRouter", disconnect: "Unlink" }} />

// Full control via render prop
<OpenRouterConnect>
  {({ connected, connect, disconnect, loading, error }) => (
    connected
      ? <button onClick={disconnect}>Unlink</button>
      : <button onClick={connect} disabled={loading}>Connect</button>
  )}
</OpenRouterConnect>
```

Props: `callbackUrl`, `authUrl`, `onConnected`, `onDisconnected`, `onError`, `statusUrl`, `disconnectUrl`, `className`, `style`, `labels` (`connect`, `disconnect`, `connected`, `loading`), `children` (render prop returning `OpenRouterConnectState`).

### OpenRouterCallback

Place on `/auth/callback`. Detects `?code=`, POSTs to your server, redirects home.

```tsx
import { OpenRouterCallback } from "@moikapy/openrouter-auth/react";

export default function AuthCallback() {
  return <OpenRouterCallback redirectUrl="/" />;
}
```

Props: `callbackEndpoint` (default `/auth/callback`), `redirectUrl` (default `/`), `onSuccess`, `onError`, `loadingMessage`, `errorRender`.

## Server Integration

### Next.js (with React components)

**Callback route handler** (receives POST from `OpenRouterCallback`):

```typescript
import { exchangeCodeAndSetCookie } from "@moikapy/openrouter-auth/next";
import { getCodeVerifier, clearOAuthState } from "@moikapy/openrouter-auth/pkce";

export async function POST(request: Request) {
  const { code } = await request.json();
  const verifier = getCodeVerifier();
  if (!code || !verifier) {
    return Response.json({ error: "Missing code or verifier" }, { status: 400 });
  }

  await exchangeCodeAndSetCookie(code, verifier, {
    encryptKey: process.env.OPENROUTER_ENCRYPT_KEY,
    previousKeys: process.env.OPENROUTER_ENCRYPT_KEY_PREVIOUS?.split(","),
  });
  clearOAuthState();
  return Response.json({ ok: true });
}
```

**Use the API key in any route** (auto re-encrypts if key was rotated):

```typescript
import { getApiKeyFromCookie } from "@moikapy/openrouter-auth/next";

const apiKey = await getApiKeyFromCookie({
  encryptKey: process.env.OPENROUTER_ENCRYPT_KEY,
  previousKeys: process.env.OPENROUTER_ENCRYPT_KEY_PREVIOUS?.split(","),
});
if (!apiKey) return new Response("Not connected or session expired", { status: 401 });
// use as Bearer token
```

### Express / Hono / Generic Server

```typescript
import {
  exchangeAndEncrypt,
  decryptFromCookie,
  encryptForCookie,
  buildCookieOptions,
} from "@moikapy/openrouter-auth/server";

// Callback — exchange code and encrypt
const encrypted = await exchangeAndEncrypt(code, verifier, {
  encryptKey: process.env.OPENROUTER_ENCRYPT_KEY,
});
res.cookie("or_session", encrypted, buildCookieOptions());

// Use the API key — returns null if expired/invalid
const result = await decryptFromCookie(req.cookies.or_session, {
  encryptKey: process.env.OPENROUTER_ENCRYPT_KEY,
  previousKeys: process.env.OPENROUTER_ENCRYPT_KEY_PREVIOUS?.split(","),
});
if (!result) return res.status(401).json({ error: "Not connected" });

// Re-encrypt with current key if a previous key was used (rotation)
if (result.needsReEncrypt) {
  const newCookie = await encryptForCookie(result.apiKey, { encryptKey: process.env.OPENROUTER_ENCRYPT_KEY });
  res.cookie("or_session", newCookie, buildCookieOptions());
}
```

### Cloudflare Workers

Works automatically — reads `OPENROUTER_ENCRYPT_KEY` from Workers env. Set it with:
```bash
wrangler secret put OPENROUTER_ENCRYPT_KEY
wrangler secret put OPENROUTER_ENCRYPT_KEY_PREVIOUS  # for rotation
```

### Plain Crypto (no cookies, no frameworks)

```typescript
import { encryptApiKey, decryptApiKey, SessionExpiredError } from "@moikapy/openrouter-auth/crypto";

// Encrypt
const encrypted = await encryptApiKey("sk-or-xxx", hexKey, {
  previousKeys: ["oldKey1", "oldKey2"],  // for rotation
  sessionMaxAge: 7 * 24 * 60 * 60,       // 7 days
});

// Decrypt — returns DecryptResult with metadata
try {
  const result = await decryptApiKey(encrypted, hexKey, {
    previousKeys: ["oldKey1"],
    sessionMaxAge: 7 * 24 * 60 * 60,
  });
  console.log(result.apiKey);       // plaintext key
  console.log(result.isCurrentKey);  // false = rotated, should re-encrypt
  console.log(result.issuedAt);      // when the session was created
} catch (err) {
  if (err instanceof SessionExpiredError) {
    // Session is too old — redirect to re-auth
  }
}
```

## Key Rotation

When you need to rotate the encryption key (compromise, policy, or periodic rotation):

1. Generate a new key: `openssl rand -hex 32`
2. Set `OPENROUTER_ENCRYPT_KEY` to the **new** key
3. Set `OPENROUTER_ENCRYPT_KEY_PREVIOUS` to the **old** key (comma-separated for multiple)
4. Existing cookies decrypt with the old key and **auto re-encrypt** with the new key on read
5. After `sessionMaxAge` days (default 30), remove `OPENROUTER_ENCRYPT_KEY_PREVIOUS`
6. Users with stale cookies get `null` and must re-authenticate

In Express/Hono, check `result.needsReEncrypt` and update the cookie:

```typescript
const result = await decryptFromCookie(cookie, config);
if (result?.needsReEncrypt) {
  const newCookie = await encryptForCookie(result.apiKey, config);
  res.cookie("or_session", newCookie, buildCookieOptions());
}
```

In Next.js, `getApiKeyFromCookie()` handles this automatically — it re-encrypts and updates the cookie for you.

## Session Expiry

Sessions expire in **30 days** by default. Enforced two ways:

1. **Cookie `maxAge`** — browser deletes the cookie after 30 days
2. **Embedded timestamp** — encrypted *inside* the ciphertext, can't be forged. Server rejects expired sessions even if the cookie is present.

Custom expiry:

```typescript
// 7-day sessions
await getApiKeyFromCookie({
  encryptKey: process.env.OPENROUTER_ENCRYPT_KEY,
  sessionMaxAge: 7 * 24 * 60 * 60,
});
```

`SessionExpiredError` is thrown from `decryptApiKey()` if the session is expired. In Next.js and server helpers, expired sessions return `null` — redirect to re-auth.

## Security

- **AES-256-GCM** — authenticated encryption. Can't tamper with the payload without detection.
- **Key rotation with fingerprint** — encrypted payload includes a 4-byte key fingerprint (SHA-256 prefix). Decryption finds the right key automatically. Re-encrypts with current key on read.
- **Session expiry inside ciphertext** — timestamp is authenticated by GCM. Can't extend a session by modifying the cookie.
- **PKCE S256** — code_verifier never sent over the wire, only SHA-256 challenge.
- **httpOnly + Secure + SameSite=Lax** — JavaScript can't read the cookie, HTTPS only, CSRF protected.
- **HTTPS validation** — rejects non-HTTPS auth URLs (localhost exempted for dev).
- **No error leakage** — server error responses expose only status codes, not bodies.
- **`getCodeVerifier()` throws** — if the verifier is missing (expired session), throws with a clear message instead of returning null silently.

## Encrypted Payload Format

```
[0x01] [keyFingerprint:4] [timestamp:4] [iv:12] [ciphertext+authTag]
```

- `0x01` — format version
- `keyFingerprint` — first 4 bytes of SHA-256(key), identifies which key to use
- `timestamp` — uint32 seconds since epoch (valid until 2106), enforced on decrypt
- `iv` — 12-byte random IV (unique per encryption)
- `ciphertext+authTag` — AES-256-GCM output with 16-byte authentication tag

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_ENCRYPT_KEY` | Yes (or pass explicitly) | 64-char hex (256-bit AES key). Current key used for encryption. |
| `OPENROUTER_ENCRYPT_KEY_PREVIOUS` | For rotation | Comma-separated previous keys. Decryption only. Remove after sessionMaxAge days. |

## Common Mistakes

1. **Forgetting `getCodeVerifier()` throws** — it now throws instead of returning null. Wrap in try/catch or check for the error message.

2. **Not handling `needsReEncrypt`** — in Express/Hono, check `result.needsReEncrypt` and update the cookie. Next.js handles this automatically.

3. **Passing `encryptKey` from client to server** — never do this. The encryption key lives server-side only.

4. **Mismatched `sessionMaxAge` and `cookieMaxAge`** — the cookie maxAge should equal or exceed `sessionMaxAge`. If the cookie expires before the embedded timestamp, sessions die silently.

## Ollama Key Support (Next.js only)

Same encryption, separate cookie (`scholar_ollama`):

```typescript
import { setOllamaApiKey, getOllamaKeyFromCookie, deleteOllamaCookie } from "@moikapy/openrouter-auth/next";

await setOllamaApiKey("sk-ollama-xxx", { encryptKey: process.env.OPENROUTER_ENCRYPT_KEY });
const key = await getOllamaKeyFromCookie({ encryptKey: process.env.OPENROUTER_ENCRYPT_KEY });
```

Supports the same `previousKeys` and `sessionMaxAge` config. Auto re-encrypts on rotation.