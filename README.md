# @moikapy/openrouter-auth

> OAuth PKCE + AES-256-GCM encryption for OpenRouter — framework-agnostic, Cloudflare Workers compatible.

Handles the full OpenRouter OAuth flow: user clicks "Connect" → PKCE redirect → callback exchange → encrypted API key stored in httpOnly cookie.

## Install

```bash
bun add @moikapy/openrouter-auth
```

## Client-side (browser)

```typescript
import { startOAuth, isConnected, disconnect } from "@moikapy/openrouter-auth/pkce";

// Start the OAuth PKCE flow — redirects to openrouter.ai, comes back with code
await startOAuth();

// Check if already connected
const connected = isConnected();

// Disconnect — clears local state (also call server endpoint to delete cookie)
await disconnect();
```

## Server-side (Next.js)

```typescript
import { getApiKeyFromCookie, exchangeCodeAndSetCookie, deleteAuthCookie } from "@moikapy/openrouter-auth/server";

// In /auth/callback route — exchange OAuth code for API key, set encrypted cookie
const apiKey = await exchangeCodeAndSetCookie(request, {
  clientId: process.env.OPENROUTER_CLIENT_ID!,
  encryptKey: process.env.OPENROUTER_ENCRYPT_KEY!,
});

// In any API route — decrypt API key from cookie
const apiKey = await getApiKeyFromCookie(request, {
  encryptKey: process.env.OPENROUTER_ENCRYPT_KEY!,
});

// Disconnect — delete the cookie
await deleteAuthCookie(response);
```

## Encryption

API keys are encrypted with AES-256-GCM using the Web Crypto API (works in browser, Node.js, and Cloudflare Workers). The encryption key is provided via `OPENROUTER_ENCRYPT_KEY` environment variable.

Cookie settings:
- `httpOnly` — not accessible from JavaScript
- `Secure` — HTTPS only
- `SameSite=Lax` — prevents CSRF
- `maxAge=1yr` — persistent

## Exports

| Path | Description |
|---|---|
| `@moikapy/openrouter-auth` | Types only |
| `@moikapy/openrouter-auth/pkce` | Client PKCE helpers |
| `@moikapy/openrouter-auth/server` | Server-side cookie helpers |
| `@moikapy/openrouter-auth/crypto` | Low-level encrypt/decrypt |

## License

MIT