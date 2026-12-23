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
| `/stats/` | Private numbers and comment moderation (needs the stats key) | `public/stats/index.html` |

Every game page loads `/hub.js`, which adds a **← All games** button (and an **Esc** prompt to leave) and sends an anonymous heartbeat for the visitor counts.

### Adding a game
1. Put the game at its own URL: a plain HTML game in `public/<slug>/index.html`, or another Vite page (add it to `build.rollupOptions.input` in `vite.config.ts`).
2. Add `<script src="/hub.js" data-game="<slug>" defer></script>` before `</body>` / `</head>`. If the game has UI along the bottom edge, add `data-bottom="52"` (pixels) so the back button clears it.
3. Add `src/games/<slug>/game.json` (`name`, `slug`, `path`, `description`, `status` = `live` or `soon`, `sort_order`, `tags`, `cover`) and a 16:9 `cover.jpg` (about 800x450) next to it. The lobby picks it up automatically.

### Games by other people

`src/lobby/found.json` lists them (name, play link, description, who posted it, their post, tags). They are links only: no copied files. `id` must never change (ratings hang on it). The picture is `src/lobby/thumbs/<id>.jpg` (640x360), the share picture the game itself publishes; take it down if the maker asks. Without one the card shows the name. `cats` puts a game under the category buttons (the list is `CATS` in `src/lobby/main.ts`; our own games have it in `game.json`). `likes` is the likes on the maker's post when it was added, a head start until people here have tried it. Set `shared` when the person who posted it may not be the maker, `maker` when you know who made it, and `off` to hide an entry.

Pictures for shared links are `public/og/<page>.jpg` (1200x630), used by the `og:` tags in each page.

## Visitors, plays and ratings

Cloudflare Pages Functions (`functions/api/`, shared code in `server/`) with a **D1** database. Until a database is connected the site works, the counters show dashes, and stars and comments stay hidden.

- **Counted:** visitors, plays per game, time on our own games, country, phone or computer, and the site someone came from (or a `?ref=name` tag on the link). A visitor is a random id kept in their browser. IP addresses are never stored.
- **Games on other sites:** only that the link was opened from here. What happens there can't be seen.
- **Order of the cards:** "Popular" mixes recent opens (each visitor once a day, fading by half every 5 days) with the star rating. Games few people have tried get a head start from `likes` and some daily luck. See `popular` in `src/lobby/main.ts`.
- **Ratings:** 1 to 5 stars, one per browser and game, only after opening the game from this site.
- **Comments:** same rule, up to 300 letters, no links, five a day per browser. They show straight away. Three reports hide one, and `/stats/` has a Hide button for each.
- **`/stats/`:** the private numbers, opened with the stats key.

A game added to the site also has to be added to `HERE` in `server/db.ts`; games in `found.json` are picked up by themselves. Type-check the functions with `npx tsc -p tsconfig.functions.json --noEmit`.

One-time setup in the Cloudflare dashboard:
1. **Storage & Databases → D1 → Create database**, name it `livgame-stats`. The site makes its own tables.
2. **Workers & Pages → livgame → Settings → Bindings → Add → D1 database**: variable name `DB`, pick `livgame-stats`. Do it for **Production**; previews then stay without a database, so test clicks are not counted.
3. Same page, **Variables and secrets**: add a secret named `STATS_KEY` with a long random password.
4. **Deployments → latest → Retry deployment**, then open `/stats/` and enter the key.

Free allowance: a visitor writes about two rows a minute, so 100,000 rows a day is roughly 800 visitor-hours. The main page's numbers are shared between visitors for 20 s to save reads.

## Deployment

Pushes to `main` on [github.com/lakar-team/LivGame](https://github.com/lakar-team/LivGame)
auto-deploy to Cloudflare Pages
([dashboard](https://dash.cloudflare.com/74e41ff5246dd3dee09a6e81385ef513/pages/view/livgame)).
Build command: `npm run build`. Output directory: `dist`. Pages Functions in `functions/` deploy with it.
