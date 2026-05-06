import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    pkce: "src/pkce.ts",
    crypto: "src/crypto.ts",
    server: "src/server.ts",
    next: "src/next.ts",
    react: "src/react/index.tsx",
  },
  format: ["esm"],
  target: "node18",
  dts: true,
  clean: true,
  outDir: "dist",
  external: ["next", "next/headers", "@cloudflare/next-on-pages", "react", "react-dom"],
});