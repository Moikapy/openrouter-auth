import * as react_jsx_runtime from 'react/jsx-runtime';

/**
 * React components for OpenRouter OAuth.
 *
 * Drop-in UI: <OpenRouterConnect /> renders connect/disconnect with OAuth flow.
 * <OpenRouterCallback /> handles the post-redirect code exchange on the callback page.
 *
 * Import from `@moikapy/openrouter-auth/react`
 */
interface OpenRouterConnectProps {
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
interface OpenRouterConnectState {
    connected: boolean;
    loading: boolean;
    error: string | null;
    connect: () => void;
    disconnect: () => void;
}
declare function OpenRouterConnect(props: OpenRouterConnectProps): react_jsx_runtime.JSX.Element;
interface OpenRouterCallbackProps {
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
declare function OpenRouterCallback(props: OpenRouterCallbackProps): react_jsx_runtime.JSX.Element;

export { OpenRouterCallback, type OpenRouterCallbackProps, OpenRouterConnect, type OpenRouterConnectProps, type OpenRouterConnectState };
