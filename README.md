# Livgame

A customizable-character co-op adventure game. The player falls out of a
black hole into a surreal circus world alongside a companion character,
landing among the Digital Circus cast. Personal, non-commercial fan project.

## Stack

- [Vite](https://vitejs.dev/) + TypeScript
- [React](https://react.dev/) for UI (menus, character customization, HUD)
- [three.js](https://threejs.org/) via [react-three-fiber](https://docs.pmnd.rs/react-three-fiber) + [drei](https://github.com/pmndrs/drei)

## Getting started

This folder lives on Google Drive — **do not run `npm install` directly
here**, it corrupts `node_modules`. Use the build wrapper instead. See
[BUILD.md](./BUILD.md) for why and how.

```powershell
.\build.ps1 -Dev       # install deps (first run) + start the dev server
.\build.ps1            # production build -> dist/
```

## Site layout (a lobby of games)

| URL | What | Where it lives |
|---|---|---|
| `/` | Lobby with one cover card per game, plus "N here right now" | `index.html`, `src/lobby/` |
| `/circus/` | Livgame (React + three.js) | `circus/index.html` → `src/` |
| `/demon-hunter/` | Demon Hunter: Void Slayer (single HTML file) | `public/demon-hunter/index.html` |
| `/longshot/` | Longshot, a sniper game (TypeScript + three.js; models in `public/models/`, see `tools/models/README.md`) | `longshot/index.html` → `src/longshot/` |
| `/stats/` | Private visitor numbers (needs the stats key) | `public/stats/index.html` |

Every game page loads `/hub.js`, which adds a **← All games** button (and an **Esc** prompt to leave) and sends an anonymous heartbeat for the visitor counts.

### Adding a game
1. Put the game at its own URL: a plain HTML game in `public/<slug>/index.html`, or another Vite page (add it to `build.rollupOptions.input` in `vite.config.ts`).
2. Add `<script src="/hub.js" data-game="<slug>" defer></script>` before `</body>` / `</head>`. If the game has UI along the bottom edge, add `data-bottom="52"` (pixels) so the back button clears it.
3. Add `src/games/<slug>/game.json` (`name`, `slug`, `path`, `description`, `status` = `live` or `soon`, `sort_order`, `tags`, `cover`) and a 16:9 `cover.jpg` (about 800x450) next to it. The lobby picks it up automatically.

### Games by other people

`src/lobby/found.json` lists them (name, play link, description, who posted it, their post, tags). They are links only: no copied files or pictures without the maker's OK. Set `shared` when the person who posted it may not be the maker, `maker` when you know who made it, and `off` to hide an entry.

Pictures for shared links are `public/og/<page>.jpg` (1200x630), used by the `og:` tags in each page.

## Visitor counts

Counted by two Cloudflare Pages Functions (`functions/api/`) backed by a **D1** database. A visitor is a random id kept in their browser, plus the 2-letter country Cloudflare reports for the request (no IP address is stored). The lobby shows people here now, total visitors and visitors per country. **Here right now** = distinct visitors with a heartbeat in the last 75 s (heartbeats go out every 30 s while the tab is visible). **Unique visitors** = distinct ids.

One-time setup in the Cloudflare dashboard (until it is done the site works and the counters show dashes). If you already ran an older `schema.sql`, also run `ALTER TABLE visitors ADD COLUMN country TEXT;` once; counting keeps working without it, just without countries:
1. **Storage & Databases → D1 → Create database**, name it `livgame-stats`. Open it, **Console**, paste the contents of `schema.sql`, run it.
2. **Workers & Pages → livgame → Settings → Bindings → Add → D1 database**: variable name `DB`, pick `livgame-stats` (do this for Production, and Preview if you want preview deploys counted).
3. Same page, **Variables and secrets**: add a secret named `STATS_KEY` with any long random string.
4. Redeploy. Open `/stats/` and enter the key.

Free-tier cost: about one D1 write per visitor every 30 s, so roughly 800 visitor-hours a day fits in the free allowance.

## Deployment

Pushes to `main` on [github.com/lakar-team/LivGame](https://github.com/lakar-team/LivGame)
auto-deploy to Cloudflare Pages
([dashboard](https://dash.cloudflare.com/74e41ff5246dd3dee09a6e81385ef513/pages/view/livgame)).
Build command: `npm run build`. Output directory: `dist`. Pages Functions in `functions/` deploy with it.
