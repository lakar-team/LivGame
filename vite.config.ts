import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      // Production serves /some-game/ from its index.html; make the dev server do the same.
      name: "folder-index",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const r = req as { url?: string };
          if (r.url) r.url = r.url.replace(/^(\/[a-z0-9-]+\/)(\?.*)?$/, "$1index.html$2");
          next();
        });
      },
    },
  ],
  resolve: {
    // The local-disk mirror dir can be reached through an OS symlink/reparse
    // point in some sandboxed shells; without this Vite's realpath-based
    // allow-list check can reject requests for files that do exist.
    preserveSymlinks: true,
  },
  server: {
    port: 5173,
    fs: { strict: false },
  },
  build: {
    // Built pages: the lobby at /, Livgame at /circus/ and Longshot at /longshot/. Other games are plain folders under public/.
    rollupOptions: { input: { main: "index.html", circus: "circus/index.html", longshot: "longshot/index.html" } },
    // three.js is large; raise the default warning limit.
    chunkSizeWarningLimit: 1600,
  },
});
