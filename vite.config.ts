import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error the project has no Node types
import { existsSync } from "node:fs";
import { ORIGIN, shares } from "./src/lobby/pages";

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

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
          let html = String(main.source); const image = existsSync(`public/${s.image}`) ? s.image : (this.warn(`no public/${s.image}: run tools/share-pictures.cjs`), "og/arcade.jpg");
          const set = (from: RegExp, to: string) => { if (!from.test(html)) this.error(`index.html has no ${from}`); html = html.replace(from, () => to); };
          set(/<title>.*?<\/title>/, `<title>${attr(s.title)}</title>`);
          for (const [k, v] of [["og:title", s.title], ["og:description", s.text], ["og:url", `${ORIGIN}/${s.path}`], ["og:image", `${ORIGIN}/${image}`], ["og:image:alt", s.title]]) set(new RegExp(`<meta property="${k}" content="[^"]*"`), `<meta property="${k}" content="${attr(v)}"`);
          set(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${attr(s.text)}"`);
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
    rollupOptions: { input: { main: "index.html", circus: "circus/index.html", longshot: "longshot/index.html" } },
    // three.js is large; raise the default warning limit.
    chunkSizeWarningLimit: 1600,
  },
});
