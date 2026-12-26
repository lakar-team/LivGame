import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error the project has no Node types
import { createHash } from "node:crypto";
// @ts-expect-error the project has no Node types
import { existsSync, readFileSync } from "node:fs";
import { ORIGIN, shares } from "./src/lobby/pages";
import { setMeta } from "./server/meta";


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
          if (r.url) r.url = r.url.replace(/^\/[gc]\/[^/.]+\/?(\?.*)?$/, "/$1").replace(/^(\/[a-z0-9-]+\/)(\?.*)?$/, "$1index.html$2");
          next();
        });
      },
    },
    {
      // Each game (/g/<slug>/) and category (/c/<slug>/) is the main page with its own title, text and picture for when it is shared.
      name: "share-pages",
      enforce: "post",
      generateBundle(_o, bundle) {
        const main = bundle["index.html"]; if (main?.type !== "asset") this.error("index.html was not built");
        for (const s of shares) {
          const image = existsSync(`public/${s.image}`) ? s.image : (this.warn(`no public/${s.image}: run tools/share-pictures.cjs`), "og/arcade.jpg");
          const html = setMeta(String(main.source), { title: s.title, text: s.text, url: `${ORIGIN}/${s.path}`, image: `${ORIGIN}/${image}?v=${createHash("sha256").update(readFileSync(`public/${image}`)).digest("hex").slice(0, 8)}` });      // a changed picture gets a new address, so apps don't keep showing the old one
          this.emitFile({ type: "asset", fileName: `${s.path}index.html`, source: html });
        }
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
    rollupOptions: { input: { main: "index.html", circus: "circus/index.html", longshot: "longshot/index.html", add: "add/index.html", terms: "terms/index.html", contact: "contact/index.html" } },
    // three.js is large; raise the default warning limit.
    chunkSizeWarningLimit: 1600,
  },
});
