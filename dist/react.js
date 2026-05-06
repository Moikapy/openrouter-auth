import {
  disconnect,
  isConnected,
  startOAuth
} from "./chunk-VTUSKDAR.js";

// src/react/index.tsx
import { useState, useEffect, useCallback } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var STYLES = {
  container: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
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
    transition: "background-color 0.15s, opacity 0.15s"
  },
  connectBtn: {
    backgroundColor: "#6366f1",
    color: "#fff"
  },
  disconnectBtn: {
    backgroundColor: "transparent",
    color: "#6b7280",
    border: "1px solid #d1d5db"
  },
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    display: "inline-block"
  },
  connectedDot: {
    backgroundColor: "#22c55e"
  }
};
function OpenRouterConnect(props) {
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
    children
  } = props;
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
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
    return () => {
      cancelled = true;
    };
  }, [statusUrl]);
  const connect = useCallback(() => {
    setLoading(true);
    startOAuth({ callbackUrl, authUrl }).catch((err) => {
      setError(err instanceof Error ? err.message : "Failed to start OAuth");
      setLoading(false);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    });
  }, [callbackUrl, authUrl, onError]);
  const disconnect2 = useCallback(async () => {
    setLoading(true);
    try {
      await disconnect(disconnectUrl);
      setConnected(false);
      setLoading(false);
      onDisconnected?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect");
      setLoading(false);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  }, [disconnectUrl, onDisconnected, onError]);
  const state = { connected, loading, error, connect, disconnect: disconnect2 };
  if (children) {
    return /* @__PURE__ */ jsx("span", { className, style, children: children(state) });
  }
  const label = labels ?? {};
  const connectText = label.connect ?? "Connect OpenRouter";
  const disconnectText = label.disconnect ?? "Disconnect";
  const connectedText = label.connected ?? "Connected";
  const loadingText = label.loading ?? "Connecting\u2026";
  return /* @__PURE__ */ jsxs("span", { className, style: { ...STYLES.container, ...style }, children: [
    error && /* @__PURE__ */ jsx("span", { style: { fontSize: "12px", color: "#ef4444" }, children: error }),
    connected ? /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx(
        "span",
        {
          style: { ...STYLES.statusDot, ...STYLES.connectedDot },
          title: connectedText
        }
      ),
      /* @__PURE__ */ jsx("span", { style: { fontSize: "13px", color: "#6b7280" }, children: connectedText }),
      /* @__PURE__ */ jsx(
        "button",
        {
          onClick: disconnect2,
          disabled: loading,
          style: {
            ...STYLES.button,
            ...STYLES.disconnectBtn,
            opacity: loading ? 0.5 : 1
          },
          children: disconnectText
        }
      )
    ] }) : /* @__PURE__ */ jsx(
      "button",
      {
        onClick: connect,
        disabled: loading,
        style: {
          ...STYLES.button,
          ...STYLES.connectBtn,
          opacity: loading ? 0.5 : 1
        },
        children: loading ? loadingText : connectText
      }
    )
  ] });
}
function OpenRouterCallback(props) {
  const {
    callbackEndpoint = "/auth/callback",
    redirectUrl = "/",
    onSuccess,
    onError,
    className,
    style,
    loadingMessage = "Connecting to OpenRouter\u2026",
    errorRender
  } = props;
  const [error, setError] = useState(null);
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
        body: JSON.stringify({ code })
      });
      if (!res.ok) {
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
  useEffect(() => {
    exchange();
  }, []);
  const retry = () => {
    setError(null);
    setRetrying(true);
    exchange().finally(() => setRetrying(false));
  };
  if (error && errorRender) {
    return /* @__PURE__ */ jsx("span", { className, style, children: errorRender(error, retry) });
  }
  if (error) {
    return /* @__PURE__ */ jsxs("span", { className, style, children: [
      /* @__PURE__ */ jsx("div", { style: { color: "#ef4444", fontSize: "14px", marginBottom: "8px" }, children: error }),
      /* @__PURE__ */ jsx(
        "button",
        {
          onClick: retry,
          disabled: retrying,
          style: {
            ...STYLES.button,
            ...STYLES.connectBtn,
            opacity: retrying ? 0.5 : 1
          },
          children: "Retry"
        }
      )
    ] });
  }
  return /* @__PURE__ */ jsx("span", { className, style, children: /* @__PURE__ */ jsx("div", { style: { fontSize: "14px", color: "#6b7280" }, children: loadingMessage }) });
}
export {
  OpenRouterCallback,
  OpenRouterConnect
};
