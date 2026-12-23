// The lobby: one card per game. Games are described by src/games/<slug>/game.json (+ cover.jpg next to it).
// To add a game: add that folder, and put the game itself at /<path>/ (a Vite entry or a folder under public/).
interface Game {
  name: string; slug: string; path: string; description: string;
  status?: "live" | "soon"; sort_order?: number; tags?: string[]; cover?: string;
}

const SITE_NAME = "Livgame Arcade";

const manifests = import.meta.glob<Game>("/src/games/*/game.json", { eager: true, import: "default" });
const covers = import.meta.glob<string>("/src/games/*/*.{jpg,jpeg,png,webp}", { eager: true, query: "?url", import: "default" });

const games = Object.entries(manifests)
  .map(([file, g]) => ({ ...g, coverUrl: g.cover ? covers[file.replace("game.json", g.cover)] : undefined }))
  .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

document.title = SITE_NAME;
document.getElementById("site-name")!.textContent = SITE_NAME;

document.getElementById("grid")!.innerHTML = games.map(g => {
  const soon = g.status === "soon";
  const cover = g.coverUrl ? `<img src="${g.coverUrl}" alt="" loading="lazy" width="800" height="450">` : "";
  const inner = `
    <div class="cover">${cover}<span class="badge${soon ? " soon" : ""}" data-live="${esc(g.slug)}" ${soon ? "" : "hidden"}>${soon ? "Coming soon" : ""}</span></div>
    <div class="body"><h2>${esc(g.name)}</h2><p>${esc(g.description)}</p>
    <div class="tags">${(g.tags ?? []).map(t => `<span>${esc(t)}</span>`).join("")}</div></div>`;
  return soon ? `<div class="card soon">${inner}</div>` : `<a class="card" href="${esc(g.path)}">${inner}</a>`;
}).join("");

// Live counters: people here now, total visitors, and where they come from (country, from Cloudflare).
// Until the visitor database is connected the numbers show as "–".
const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (c: string) => { if (c === "XX") return "Unknown"; try { return names?.of(c) ?? c; } catch { return c; } };

async function refreshLive() {
  try {
    const r = await fetch("/api/stats", { cache: "no-store" });
    const d = await r.json() as {
      live: { total: number; games: Record<string, number> } | null;
      visitors?: { total: number; countries: { country: string; n: number }[] };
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
    document.querySelectorAll<HTMLElement>("[data-live]").forEach(el => {
      if (el.classList.contains("soon")) return;
      const n = d.live!.games[el.dataset.live!] ?? 0;
      el.hidden = n === 0; el.textContent = `${n} playing`;
    });
  } catch { /* offline or no backend: leave the dashes */ }
}
refreshLive();
setInterval(() => { if (!document.hidden) refreshLive(); }, 20000);
