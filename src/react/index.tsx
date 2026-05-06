/**
 * React components for OpenRouter OAuth.
 *
 * Drop-in UI: <OpenRouterConnect /> renders connect/disconnect with OAuth flow.
 * <OpenRouterCallback /> handles the post-redirect code exchange on the callback page.
 *
 * Import from `@moikapy/openrouter-auth/react`
 */

import { useState, useEffect, useCallback } from "react";
import { startOAuth, isConnected, disconnect as pkceDisconnect } from "../pkce";

// ── Types ─────────────────────────────────────────────────────────────

export interface OpenRouterConnectProps {
  /** Callback URL for OAuth. Defaults to `${window.location.origin}/auth/callback` */
  callbackUrl?: string;
  /** OpenRouter auth URL. Defaults to https://openrouter.ai/auth */
  authUrl?: string;
  /** Called when user successfully connects */
  onConnected?: () => void;
  /** Called when user disconnects */
  onDisconnected?: () => void;
  /** Called on any error */
  onError?: (error: Error) => void;
  /** Custom status endpoint. Defaults to "/api/v1/auth/status" */
  statusUrl?: string;
  /** Custom disconnect endpoint. Defaults to "/api/v1/auth/disconnect" */
  disconnectUrl?: string;
  /** Custom class name for the outer container */
  className?: string;
  /** Custom styles for the outer container */
  style?: React.CSSProperties;
  /** Custom labels */
  labels?: {
    connect?: string;
    disconnect?: string;
    connected?: string;
    loading?: string;
  };
  /** Render prop — full control over UI */
  children?: (state: OpenRouterConnectState) => React.ReactNode;
}

export interface OpenRouterConnectState {
  connected: boolean;
  loading: boolean;
  error: string | null;
  connect: () => void;
  disconnect: () => void;
}

// ── Default styles ────────────────────────────────────────────────────

const STYLES = {
  container: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  } as React.CSSProperties,
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "8px 16px",
    fontSize: "14px",
    fontWeight: 500,
    lineHeight: "20px",
    borderRadius: "6px",
    border: "none",
    cursor: "pointer",
    transition: "background-color 0.15s, opacity 0.15s",
  } as React.CSSProperties,
  connectBtn: {
    backgroundColor: "#6366f1",
    color: "#fff",
  } as React.CSSProperties,
  disconnectBtn: {
    backgroundColor: "transparent",
    color: "#6b7280",
    border: "1px solid #d1d5db",
  } as React.CSSProperties,
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    display: "inline-block",
  } as React.CSSProperties,
  connectedDot: {
    backgroundColor: "#22c55e",
  } as React.CSSProperties,
} as const;

// ── OpenRouterConnect ──────────────────────────────────────────────────

export function OpenRouterConnect(props: OpenRouterConnectProps) {
  const {
    callbackUrl,
    authUrl,
    onConnected,
    onDisconnected,
    onError,
    statusUrl,
    disconnectUrl,
    className,
    style,
    labels,
    children,
  } = props;

  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check connection on mount
  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const ok = await isConnected(statusUrl);
        if (!cancelled) {
          setConnected(ok);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to check status");
          setLoading(false);
        }
      }
    }
    check();
    return () => { cancelled = true; };
  }, [statusUrl]);

  const connect = useCallback(() => {
    setLoading(true);
    startOAuth({ callbackUrl, authUrl }).catch((err) => {
      setError(err instanceof Error ? err.message : "Failed to start OAuth");
      setLoading(false);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    });
  }, [callbackUrl, authUrl, onError]);

  const disconnect = useCallback(async () => {
    setLoading(true);
    try {
      await pkceDisconnect(disconnectUrl);
      setConnected(false);
      setLoading(false);
      onDisconnected?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect");
      setLoading(false);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  }, [disconnectUrl, onDisconnected, onError]);

  const state: OpenRouterConnectState = { connected, loading, error, connect, disconnect };

  // Render prop — full control
  if (children) {
    return <span className={className} style={style}>{children(state)}</span>;
  }

  // Default UI
  const label = labels ?? {};
  const connectText = label.connect ?? "Connect OpenRouter";
  const disconnectText = label.disconnect ?? "Disconnect";
  const connectedText = label.connected ?? "Connected";
  const loadingText = label.loading ?? "Connecting…";

  return (
    <span className={className} style={{ ...STYLES.container, ...style }}>
      {error && (
        <span style={{ fontSize: "12px", color: "#ef4444" }}>{error}</span>
      )}

      {connected ? (
        <>
          <span
            style={{ ...STYLES.statusDot, ...STYLES.connectedDot }}
            title={connectedText}
          />
          <span style={{ fontSize: "13px", color: "#6b7280" }}>
            {connectedText}
          </span>
          <button
            onClick={disconnect}
            disabled={loading}
            style={{
              ...STYLES.button,
              ...STYLES.disconnectBtn,
              opacity: loading ? 0.5 : 1,
            }}
          >
            {disconnectText}
          </button>
        </>
      ) : (
        <button
          onClick={connect}
          disabled={loading}
          style={{
            ...STYLES.button,
            ...STYLES.connectBtn,
            opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? loadingText : connectText}
        </button>
      )}
    </span>
  );
}

// ── OpenRouterCallback ────────────────────────────────────────────────

export interface OpenRouterCallbackProps {
  /** URL to POST the code+verifier to. Defaults to "/auth/callback" */
  callbackEndpoint?: string;
  /** URL to redirect to after successful exchange. Defaults to "/" */
  redirectUrl?: string;
  /** Called after successful exchange */
  onSuccess?: () => void;
  /** Called on exchange failure */
  onError?: (error: Error) => void;
  /** Custom class name */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
  /** Custom loading message */
  loadingMessage?: string;
  /** Custom error render */
  errorRender?: (error: string, retry: () => void) => React.ReactNode;
}

/**
 * Place this on your /auth/callback page.
 * Detects the ?code param, sends it to your server, and redirects home.
 */
export function OpenRouterCallback(props: OpenRouterCallbackProps) {
  const {
    callbackEndpoint = "/auth/callback",
    redirectUrl = "/",
    onSuccess,
    onError,
    className,
    style,
    loadingMessage = "Connecting to OpenRouter…",
    errorRender,
  } = props;

  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const exchange = useCallback(async () => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) {
      setError("No authorization code found in URL.");
      return;
    }

    try {
      const res = await fetch(callbackEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      if (!res.ok) {
        // Don't expose server response details to the client
        throw new Error(`Exchange failed: ${res.status}`);
      }

      onSuccess?.();
      window.location.href = redirectUrl;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Exchange failed";
      setError(msg);
      onError?.(err instanceof Error ? err : new Error(msg));
    }
  }, [callbackEndpoint, redirectUrl, onSuccess, onError]);

  // Run exchange on mount
  useEffect(() => {
    exchange();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => {
    setError(null);
    setRetrying(true);
    exchange().finally(() => setRetrying(false));
  };

  if (error && errorRender) {
    return <span className={className} style={style}>{errorRender(error, retry)}</span>;
  }

  if (error) {
    return (
      <span className={className} style={style}>
        <div style={{ color: "#ef4444", fontSize: "14px", marginBottom: "8px" }}>
          {error}
        </div>
        <button
          onClick={retry}
          disabled={retrying}
          style={{
            ...STYLES.button,
            ...STYLES.connectBtn,
            opacity: retrying ? 0.5 : 1,
          }}
        >
          Retry
        </button>
      </span>
    );
  }

  return (
    <span className={className} style={style}>
      <div style={{ fontSize: "14px", color: "#6b7280" }}>
        {loadingMessage}
      </div>
    </span>
  );
}