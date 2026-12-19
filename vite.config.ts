import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Builds a Cloudflare Worker: dist/server/server.js (SSR + API) and dist/client (static assets).
export default defineConfig({
  ssr: {
    noExternal: true,
    external: ["cloudflare:workers"],
  },
  build: {
    rollupOptions: { external: [/^cloudflare:/] },
  },
  plugins: [tanstackStart({ server: { entry: "server" } }), react()],
});
