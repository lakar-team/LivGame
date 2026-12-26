import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error the project has no Node types
import { createHash } from "node:crypto";
// @ts-expect-error the project has no Node types
import { existsSync, readFileSync } from "node:fs";
import { ORIGIN, shares } from "./src/lobby/pages";
import { fileOf } from "./src/lobby/picfile";
import { setMeta } from "./server/meta";
// @ts-expect-error the project has no Node types
const env: Record<string, string | undefined> = process.env;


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
      // The live site's build saves the pictures of added games as files (see src/lobby/kept.ts). KEEP_PICTURES=1 does it elsewhere, to try it. What can't be fetched is left to the database.
      name: "saved-pictures",
      resolveId: id => id === "virtual:pics" ? "\0pics" : undefined,
      async load(id) {
        if (id !== "\0pics") return; const got: string[] = []; if (env.CF_PAGES_BRANCH !== "main" && !env.KEEP_PICTURES) return "export default []";
        const get = (path: string) => fetch(ORIGIN + path, { signal: AbortSignal.timeout(15000) }).then(r => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r; });
        try {
          const todo = (await (await get("/api/games")).json() as { pic: string; off?: boolean }[]).filter(g => !g.off && fileOf(g.pic)).map(g => g.pic).slice(-10000);      // a free site holds 20,000 files
          await Promise.all(Array.from({ length: 8 }, async () => {
            for (let src; (src = todo.pop());) try { const r = await get(src); if (r.headers.get("content-type") !== "image/jpeg") continue; this.emitFile({ type: "asset", fileName: fileOf(src), source: new Uint8Array(await r.arrayBuffer()) }); got.push(src); } catch (e) { this.warn(`picture not saved: ${e}`); }
          }));
        } catch (e) { this.warn(`no pictures saved: ${e}`); }
        this.info(`${got.length} pictures saved as files`); return `export default ${JSON.stringify(got.sort())}`;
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
