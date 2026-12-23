// The lobby: one card per game. Games are described by src/games/<slug>/game.json (+ cover.jpg next to it).
// To add a game: add that folder, and put the game itself at /<path>/ (a Vite entry or a folder under public/).
import { openTalk } from "./comments";
import found from "./found.json";

interface Game {
  name: string; slug: string; path: string; description: string;
  status?: "live" | "soon"; sort_order?: number; tags?: string[]; cover?: string;
}

// Pictures for them: src/lobby/thumbs/<id>.jpg (640x360), the share picture the game itself publishes.
// Games by other people: links only, in src/lobby/found.json. `shared` means `by` posted it but may not be the maker; `maker` names them when known; `off` hides an entry.
interface Found { id: string; name: string; play: string; description: string; by: string; shared?: boolean; maker?: string; off?: boolean; post: string; tags: string[] }

declare global { interface Window { LG?: { vid: string; post(url: string, body: unknown): Promise<Response>; opened(id: string): Promise<unknown>; stars(box: HTMLElement, id: string, name: string, done: (r: { stars?: number; votes?: number; error?: string }, give: number) => void): void } } }

const SITE_NAME = "Livgame Arcade";

const manifests = import.meta.glob<Game>("/src/games/*/game.json", { eager: true, import: "default" });
const covers = import.meta.glob<string>("/src/games/*/*.{jpg,jpeg,png,webp}", { eager: true, query: "?url", import: "default" });

const games = Object.entries(manifests)
  .map(([file, g]) => ({ ...g, coverUrl: g.cover ? covers[file.replace("game.json", g.cover)] : undefined }))
  .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

document.title = SITE_NAME;
document.getElementById("site-name")!.textContent = SITE_NAME;

// The same card for our own games and other people's. The title link covers the card, so the stars and the maker's name can be clicked too.
interface Item { id: string; name: string; href: string; away: boolean; img?: string; description: string; tags: string[]; foot: string; soon?: boolean }
const thumbs = import.meta.glob<string>("/src/lobby/thumbs/*.jpg", { eager: true, query: "?url", import: "default" });
const here: Item[] = games.map(g => ({ id: g.slug, name: g.name, href: g.path, away: false, img: g.coverUrl, description: g.description, tags: g.tags ?? [], foot: "", soon: g.status === "soon" }));
const away: Item[] = (found as Found[]).filter(f => !f.off).map(f => ({
  id: f.id, name: f.name, href: f.play, away: true, img: thumbs[`/src/lobby/thumbs/${f.id}.jpg`], description: f.description, tags: f.tags,
  foot: `<p class="by">${f.maker ? `By ${esc(f.maker)}, shared by` : f.shared ? "Shared by" : "By"} <a href="${esc(f.post)}" target="_blank" rel="noopener">@${esc(f.by)}</a><span class="host">${esc(new URL(f.play).hostname.replace(/^www\./, ""))} ↗</span></p>`,
}));
const card = (g: Item) => `
  <article class="card${g.soon ? " soon" : ""}" data-id="${esc(g.id)}">
    <div class="cover">${g.img ? `<img src="${g.img}" alt="" loading="lazy" width="640" height="360">` : `<span class="noimg" aria-hidden="true">${esc(g.name)}</span>`}<span class="badge${g.soon ? " soon" : ""}" ${g.soon ? "" : "hidden"}>${g.soon ? "Coming soon" : ""}</span></div>
    <div class="body"><h3>${g.soon ? esc(g.name) : `<a href="${esc(g.href)}"${g.away ? ' target="_blank" rel="noopener"' : ""}>${esc(g.name)}</a>`}</h3><p>${esc(g.description)}</p>
      <div class="tags">${g.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>
      <div class="rate" hidden><div></div><span class="score"></span><button type="button" class="talk"></button></div>${g.foot}</div>
  </article>`;
document.getElementById("grid")!.innerHTML = here.map(card).join("");
const foundEl = document.getElementById("found")!; foundEl.innerHTML = away.map(card).join("");
const cards = new Map([...document.querySelectorAll<HTMLElement>(".card")].map(e => [e.dataset.id!, e]));

// Opening a game on another site is the only part of playing it that we can count.
for (const g of away) for (const ev of ["click", "auxclick"] as const) cards.get(g.id)!.querySelector("h3 a")!.addEventListener(ev, e => { if (ev === "click" || (e as MouseEvent).button === 1) window.LG?.opened(g.id); });

/* ---------- ratings, plays and sorting (shown once the database is connected) ---------- */
interface Score { players: number; stars: number; votes: number; comments?: number }
let scores: Record<string, Score> | null = null;
const scoreOf = (id: string): Score => scores?.[id] ?? { players: 0, stars: 0, votes: 0 };
function drawScore(id: string) {
  const s = scoreOf(id), plays = `${s.players.toLocaleString("en")} ${s.players === 1 ? "player" : "players"}`;
  cards.get(id)!.querySelector(".score")!.textContent = (s.votes ? `${(s.stars / s.votes).toFixed(1)} from ${s.votes} ${s.votes === 1 ? "rating" : "ratings"}` : "No ratings yet") + (s.players ? ` · ${plays}` : "");
  cards.get(id)!.querySelector(".talk")!.textContent = s.comments ? `${s.comments} ${s.comments === 1 ? "comment" : "comments"}` : "Comment";
}
function showRatings() {
  for (const g of [...here, ...away]) {
    if (g.soon) continue; const row = cards.get(g.id)!.querySelector<HTMLElement>(".rate")!;
    if (row.hidden && window.LG) { row.hidden = false; window.LG.stars(row.firstElementChild as HTMLElement, g.id, g.name, r => { if (r.error) { row.querySelector(".score")!.textContent = r.error === "play-first" ? "Play it first, then rate it" : "That didn't save. Try again"; return; } scores![g.id] = { ...scoreOf(g.id), stars: r.stars ?? 0, votes: r.votes ?? 0 }; drawScore(g.id); }); row.querySelector(".talk")!.addEventListener("click", () => openTalk(g.id, g.name, n => { scores![g.id] = { ...scoreOf(g.id), comments: n }; drawScore(g.id); })); }
    drawScore(g.id);
  }
  document.getElementById("sort-row")!.hidden = false;
}
// One 5-star vote shouldn't beat forty votes averaging 4.6, so every game starts with three imaginary votes of 3.5.
const rank = (id: string) => { const s = scoreOf(id); return (s.stars + 3 * 3.5) / (s.votes + 3); };
const sortEl = document.getElementById("sort") as HTMLSelectElement;
sortEl.addEventListener("change", () => {
  const list = [...away]; if (sortEl.value === "top") list.sort((a, b) => rank(b.id) - rank(a.id)); if (sortEl.value === "plays") list.sort((a, b) => scoreOf(b.id).players - scoreOf(a.id).players);
  foundEl.append(...list.map(g => cards.get(g.id)!));
});

// Live counters: people here now, total visitors, and where they come from (country, from Cloudflare).
// Until the visitor database is connected the numbers show as "–".
const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (c: string) => { if (c === "XX") return "Unknown"; try { return names?.of(c) ?? c; } catch { return c; } };

async function refreshLive() {
  try {
    const r = await fetch("/api/stats", { cache: "no-store" });
    const d = await r.json() as {
      live: { total: number; games: Record<string, number> } | null;
      visitors?: { total: number; countries: { country: string; n: number }[] }; games?: Record<string, Score>;
    };
    if (!d.live) return;
    document.getElementById("n-now")!.textContent = String(d.live.total);
    if (d.visitors) document.getElementById("n-total")!.textContent = String(d.visitors.total);
    const where = document.getElementById("where")!;
    const list = (d.visitors?.countries ?? []).filter(c => c.country !== "XX");
    const unknown = (d.visitors?.countries ?? []).find(c => c.country === "XX");
    where.hidden = list.length === 0 && !unknown;
    where.innerHTML = [...list, ...(unknown ? [unknown] : [])].slice(0, 12)
      .map(c => `<span>${esc(countryName(c.country))}<b>${c.n}</b></span>`).join("");
    for (const g of here) { if (g.soon) continue; const el = cards.get(g.id)!.querySelector<HTMLElement>(".badge")!, n = d.live.games[g.id] ?? 0; el.hidden = n === 0; el.textContent = `${n} playing now`; }
    if (!scores && d.games) { scores = d.games; showRatings(); }
  } catch { /* offline or no backend: leave the dashes */ }
}
addEventListener("DOMContentLoaded", refreshLive);      // after hub.js, which draws the stars
setInterval(() => { if (!document.hidden) refreshLive(); }, 60000);
