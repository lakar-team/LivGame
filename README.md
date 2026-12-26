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
| `/add/` | Add a game | `add/index.html`, `src/pages/add.ts` |
| `/contact/` | Messages to the owner | `contact/index.html`, `src/pages/contact.ts` |
| `/terms/` | Terms | `terms/index.html` (change the date at the top when you edit it) |
| `/stats/` | Private numbers and comment moderation (needs the stats key) | `public/stats/index.html` |

Every game page loads `/hub.js`, which adds a **← All games** button (and an **Esc** prompt to leave) and sends an anonymous heartbeat for the visitor counts.

### Adding a game
1. Put the game at its own URL: a plain HTML game in `public/<slug>/index.html`, or another Vite page (add it to `build.rollupOptions.input` in `vite.config.ts`).
2. Add `<script src="/hub.js" data-game="<slug>" defer></script>` before `</body>` / `</head>`. If the game has UI along the bottom edge, add `data-bottom="52"` (pixels) so the back button clears it.
3. Add `src/games/<slug>/game.json` (`name`, `slug`, `path`, `description`, `status` = `live` or `soon`, `sort_order`, `tags`, `cover`) and a 16:9 `cover.jpg` (about 800x450) next to it. The lobby picks it up automatically.

### Games by other people

`src/lobby/found.json` lists them (name, play link, description, who posted it, their post, tags). They are links only: no copied files. `"slide": false` keeps a game out of the slideshow at the top. `id` must never change (ratings hang on it). The picture is `src/lobby/thumbs/<id>.jpg` (640x360) with a larger one in `src/lobby/art/<id without x->.jpg` (up to 1200x675, used when the game is shown large), the share picture the game itself publishes, or a shot of its title screen; take it down if the maker asks. Without one the card shows the name. `cats` puts a game under the category buttons (the list is `src/lobby/cats.json`; our own games have it in `game.json`). `likes` is the likes on the maker's post when it was added, a head start until people here have tried it. Set `shared` when the person who posted it may not be the maker, `maker` when you know who made it, and `off` to hide an entry.

Pictures for shared links are `public/og/<page>.jpg` (1200x630), used by the `og:` tags in each page.

### Sharing

Every game has its own address, `/g/<slug>/`, and every category too, `/c/<slug>/`. "New" is not picked by anyone: it is always the ten games added last. Categories with `"from": true` stand on their own line. The list is folded behind the Category button. They show the main page with that game or category first, and carry their own title, text and picture for Threads, WhatsApp and so on. `src/lobby/pages.ts` lists them and `vite.config.ts` builds one page for each. The pictures are `public/og/*.jpg`: after adding or renaming a game or category, run `node tools/share-pictures.cjs` (needs Playwright). `src/lobby/cards.json` names the games on each category's picture and the text under it; "New" shows the games that were new when it was drawn, so draw it again now and then: `node tools/share-pictures.cjs c-new`. The logo is `public/logo.svg` and the icon `public/icon.svg`; run the same tool after changing them. A missing picture gives a build warning and the arcade's own is used.

## Live chat

`chat/` is a second, small Cloudflare project named `livgame-chat`: one room that holds a live connection to every open page, counts who is here and passes chat messages on. It keeps its own small storage, so it doesn't use the main database. Pages can't contain such a room itself, which is why it is separate. Cloudflare deploys it from this repository (deploy command `npx wrangler deploy --config chat/wrangler.toml`) when `main` changes. It has no public address; the site reaches it through the binding `CHAT` in `functions/api/chat.ts`, and the box in the corner is `src/lobby/chat.ts`. On `/stats/`, under Messages, the owner can hide, mute, post as Livgame and close the chat. While the box is closed, a new message shows in a bubble for nine seconds, the button turns yellow with the number of unread messages, and another tab shows the number in its title. If the room can't be reached, the box stays away and the rest of the site works as before.

Rules, in `chat/src/rules.ts` and `chat/src/index.ts`: no links, contact details or rude words, one message every 3 seconds, no repeats, three reports from at least two addresses hide a message, three hidden messages mute someone for a day. Messages are deleted after a day. Addresses are only used scrambled.

## Visitors, plays and ratings

Cloudflare Pages Functions (`functions/api/`, shared code in `server/`) with a **D1** database. Until a database is connected the site works, the counters show dashes, and stars and comments stay hidden.

- **Counted:** visitors, plays per game, time on our own games, country, phone or computer, and the site someone came from (or a `?ref=name` tag on the link). A visitor is a random id kept in their browser. IP addresses are never stored.
- **Visitors, visits, time:** a visitor is one browser. A visit starts when someone arrives, or returns after half an hour away (`TRIP` in `server/db.ts`, counted per day in the table `trips`). Days from before that table existed count one visit per visitor. Time is how long our own pages were on screen.
- **Games on other sites:** only that the link was opened from here. What happens there can't be seen.
- **Order of the cards:** "Popular" mixes recent opens (each visitor once a day, fading by half every 5 days) with the star rating. Games few people have tried get a head start from `likes` and some daily luck. See `popular` in `src/lobby/main.ts`.
- **Ratings:** 1 to 5 stars, one per browser and game, only after opening the game from this site.
- **Comments:** same rule, up to 300 letters, no links, five a day per browser. They show straight away. Three reports hide one, and `/stats/` has a Hide button for each.
- **Who is counted:** people only. Visits from cloud companies' networks (`CLOUDS` in `server/db.ts`), search engines and test browsers are skipped. Opening any page once with `?count=off` keeps that browser out; `?count=on` brings it back.
- **Reports:** every card has a flag, "Report a problem": one tap, one report per browser and game, only after opening it from here (`functions/api/fault.ts`, table `faults`). Three people naming the same fault within 30 days puts "Players report a problem" on the card. Nothing is taken down by itself: reported games are listed on `/stats/` under Games with **Fixed** and **Take down**. "Not suitable" is only shown there.
- **`/stats/`:** private, opened with the stats key, in four tabs. Numbers; Games, with an Edit button for every game (picture, link, name, maker, description, categories, take down; a new link keeps the players, ratings and comments) and the ones waiting for approval on top, and a Ratings button that shows how a game's ratings came in (times, countries, devices, what else those people did; `/api/raters`); Visitors, where you can remove tests and bots from every number; Messages, with comments. Changes to our own games are kept in the table `edits` on top of `found.json` and `game.json`, and "Undo all my changes" goes back to those.
- **Games people add:** people say whether they made the game or found it, and every game on another site has a "Change it or take it down" link on its own page. `/add/` reads the name, description and picture from the pasted link (`functions/api/look.ts`). A game stays hidden until you press "Put it live" on `/stats/`. Everything about it, the picture too, can be changed there later. It then shows up within about five minutes without a deploy, at `/g/<number>-<name>/`, with its own ratings and share preview. Limits: 10 an hour per browser, 200 waiting in total. Our own list stays in `src/lobby/found.json`.

A game added to the site also has to be added to `HERE` in `server/db.ts`; games in `found.json` are picked up by themselves. Type-check the functions with `npx tsc -p tsconfig.functions.json --noEmit`.

The database is `livgame-stats`, connected in `wrangler.toml` for the live site only; previews stay without one, so test clicks are not counted. For the stats page, add a secret named `STATS_KEY` (a long password) under **Workers & Pages → livgame → Settings → Variables and secrets** for Production, then retry the latest deployment.

Requests: everything under `/api/` and `/g/` counts toward Cloudflare's 100,000 free requests a day; plain files are free and unlimited. So the live site's build saves the pictures of added games as files (`saved-pictures` in `vite.config.ts`, `src/lobby/kept.ts`). A game approved after the last build gets its picture from the database until the next one. `.github/workflows/pictures.yml` looks once a day (04:23 in Malaysia) and publishes the site if anything new was approved, by updating `pictures.txt`. Pictures are trimmed to 16:9 so they fill their cards, and kept at 640 pixels wide (`public/shrink.js`); opening `/stats/` makes older, bigger ones smaller by itself. `KEEP_PICTURES=1 npm run build` tries this elsewhere.

Free allowance: a page on screen writes about two rows every 5 minutes and when it is left. The browser adds up the time itself (`public/hub.js`), so switching tabs back and forth costs nothing. Time in games on other sites costs nothing. It also stops for the day after 5 million rows **read** (until 00:00 UTC). So what visitors see comes through `shared()` in `server/db.ts`: one read serves everyone for five minutes, the answer is also stored as one row (`kept()`) so each part of the world doesn't read every game again, and a copy from the last week is shown while the database can't answer. Visits, ratings and comments are lost until it is back. Opening `/stats/` reads the whole period several times, so it only reloads fully every 15 minutes; never add a query there that runs once per person.

## Deployment

Pushes to `main` on [github.com/lakar-team/LivGame](https://github.com/lakar-team/LivGame)
auto-deploy to Cloudflare Pages
([dashboard](https://dash.cloudflare.com/74e41ff5246dd3dee09a6e81385ef513/pages/view/livgame)).
Build command: `npm run build`. Output directory: `dist`. Pages Functions in `functions/` deploy with it.
