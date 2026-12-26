// The main page: a sign with one big game, then every game. Add one of our own by creating src/games/<slug>/game.json + cover
// (see README "Site layout"), or someone else's in found.json. Order, search, categories, ratings and sharing all happen here.
import { openTalk } from "./comments";
import { openReport } from "./report";
import { startChat } from "./chat";
import found from "./found.json";
import cats from "./cats.json";
import { ORIGIN, slugOf } from "./pages";

interface Game { name: string; slug: string; path: string; description: string; status: "live" | "soon"; cover?: string; tags?: string[]; cats?: string[] }
// Games by other people: links only. `shared` means `by` posted it but may not be the maker; `maker` names them when known; `off` hides an entry.
interface Found { id: string; name: string; play: string; description: string; by: string; shared?: boolean; maker?: string; off?: boolean; slide?: boolean; post: string; tags: string[]; cats: string[]; likes: number }
interface Item { id: string; slug: string; name: string; href: string; away: boolean; img?: string; big?: string; description: string; tags: string[]; by: string; host: string; soon: boolean; cats: string[]; likes: number; words: string; at?: number; story?: string; slide?: boolean }
interface Score { players: number; stars: number; votes: number; comments?: number; heat?: number; trouble?: string }
type StarsDone = (r: { stars?: number; votes?: number; error?: string }, give: number) => void;
declare global { interface Window { LG?: { vid: string; post(url: string, body: unknown): Promise<Response>; opened(id: string): Promise<unknown>; played(): string[]; stars(box: HTMLElement, id: string, name: string, done: StarsDone): void } } }

const SITE_NAME = "Livgame Arcade";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/* ---------- the games ---------- */
const manifests = import.meta.glob<Game>("/src/games/*/game.json", { eager: true, import: "default" });
const covers = import.meta.glob<string>("/src/games/*/*.{jpg,jpeg,png,webp}", { eager: true, query: "?url", import: "default" });
const thumbs = import.meta.glob<string>("./thumbs/*.jpg", { eager: true, query: "?url", import: "default" });      // 640x360, for the cards
const arts = import.meta.glob<string>("./art/*.jpg", { eager: true, query: "?url", import: "default" });      // up to 1200x675, for the big game and the share pictures
const items: Item[] = [
  ...Object.entries(manifests).map(([file, g]) => ({ id: g.slug, slug: g.slug, name: g.name, href: g.path, away: false, img: g.cover ? covers[file.replace("game.json", g.cover)] : undefined, big: arts[`./art/${g.slug}.jpg`], description: g.description, tags: g.tags ?? [], by: "Made here", host: "", soon: g.status === "soon", cats: g.cats ?? [], likes: 0, words: "" })),
  ...(found as Found[]).filter(f => !f.off).map(f => ({ id: f.id, slug: slugOf(f.id), name: f.name, href: f.play, away: true, img: thumbs[`./thumbs/${f.id}.jpg`], big: arts[`./art/${slugOf(f.id)}.jpg`], description: f.description, tags: f.tags, host: new URL(f.play).hostname.replace(/^www\./, ""), soon: false, cats: f.cats, likes: f.likes, slide: f.slide, words: `${f.by} ${f.maker ?? ""}`,
    by: `${f.maker ? `By ${esc(f.maker)}, shared by` : f.shared ? "Shared by" : "By"} <a href="${esc(f.post)}" target="_blank" rel="noopener">@${esc(f.by)}</a>` })),
];
const byId = new Map(items.map(g => [g.id, g]));
/** Games people added through /add/, from the database once the owner has let them in. */
interface Extra { id: string; slug: string; url: string; name: string; about: string; story: string; maker: string; link: string; cats: string[]; at: number; pic: string; edit?: boolean; by?: boolean; off?: boolean }
const extra = (e: Extra): Item => ({ id: e.id, slug: e.slug, name: e.name, href: e.url, away: true, img: e.pic || undefined, big: e.pic || undefined, description: e.about, tags: [], by: `By ${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener nofollow">${esc(e.maker)}</a>` : esc(e.maker)}`, host: new URL(e.url).hostname.replace(/^www\./, ""), soon: false, cats: e.cats, likes: 0, words: e.maker, at: e.at, story: e.story });

/** The owner changed one of our own games on /stats/: show it that way, or leave it out. */
function change(e: Extra) {
  const g = byId.get(e.id); if (!g) return; const old = cards.get(e.id)!;
  if (e.off) { items.splice(items.indexOf(g), 1); byId.delete(e.id); text.delete(e.id); cards.delete(e.id); old.remove(); return; }
  const { by } = extra(e); Object.assign(g, { name: e.name, description: e.about, story: e.story, cats: e.cats }); if (e.by) g.by = by; if (e.pic) g.img = g.big = e.pic;
  old.insertAdjacentHTML("afterend", card(g)); cards.set(e.id, old.nextElementSibling as HTMLElement); old.remove(); text.set(e.id, wordsOf(g)); drawScore(e.id);
}

const picture = (g: Item, big = false) => { const src = big ? g.big ?? g.img : g.img; return src ? `<img src="${src}" alt=""${big ? "" : ' loading="lazy"'} width="640" height="360">` : `<span class="noimg" aria-hidden="true">${esc(g.name)}</span>`; };
const playLink = (g: Item, cls: string, inner: string) => `<a class="${cls}" href="${esc(g.href)}" data-play="${esc(g.id)}"${g.away ? ' target="_blank" rel="noopener"' : ""}>${inner}</a>`;
/** Things worth knowing before opening a game. */
const need = (g: Item) => g.tags.filter(t => /sign-in|^In |only|Webcam|Demo|Keyboard/.test(t)).join(", ");
/** Stars that are always there, with the players and a small comments button beside them. Both open the box with the rating and comments. */
const talkButton = (g: Item) => `<button type="button" class="talk" data-talk="${esc(g.id)}" data-of="rating" hidden></button>`;
const BUBBLE = `<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M3.5 4.5h13v9H9l-3.5 3v-3h-2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
const FLAG = `<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M5 17.5V3m0 .8h10.5L13 7.5l2.5 3.7H5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const numbers = (g: Item) => `<div class="nums"><span data-players="${esc(g.id)}"></span><button type="button" class="chat" data-talk="${esc(g.id)}" data-of="comments" hidden></button><button type="button" class="chat flag" data-fault="${esc(g.id)}" title="Report a problem" aria-label="Report a problem: ${esc(g.name)}" hidden>${FLAG}<span>Report a problem</span></button></div><p class="trouble" data-trouble="${esc(g.id)}" hidden>Players report a problem</p>`;
const SHARE = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 12.5V3m0 0L6.5 6.5M10 3l3.5 3.5M4 10.5V16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const card = (g: Item) => `
  <article class="card${g.soon ? " soon" : ""}" data-id="${esc(g.id)}">
    <div class="cover">${picture(g)}${g.soon ? "" : `<span class="disc" aria-hidden="true"></span>`}<span class="badge" ${g.soon ? "" : "hidden"}>${g.soon ? "Coming soon" : ""}</span></div>
    <h3>${g.soon ? esc(g.name) : playLink(g, "name", esc(g.name))}</h3>
    <p class="about">${esc(g.description)}</p>
    ${need(g) ? `<p class="need">${esc(need(g))}</p>` : ""}
    <p class="by">${g.by}</p>
    <div class="mine" hidden></div>
    ${g.soon ? "" : `<div class="acts">${talkButton(g)}<button type="button" class="share" data-share="g/${esc(g.slug)}/" aria-label="Share ${esc(g.name)}" title="Share">${SHARE}</button></div>${numbers(g)}`}
  </article>`;
const grid = $("grid"), hero = $("hero"), none = $("none"), qEl = $<HTMLInputElement>("q"), sortEl = $<HTMLSelectElement>("sort"), catsEl = $("cats");
grid.innerHTML = items.map(card).join("");
const cards = new Map([...grid.querySelectorAll<HTMLElement>(".card")].map(e => [e.dataset.id!, e]));

/* ---------- ratings and plays (shown once the database is connected) ---------- */
let scores: Record<string, Score> | null = null, live = false;
const scoreOf = (id: string): Score => scores?.[id] ?? { players: 0, stars: 0, votes: 0 };
const many = (n: number, one: string) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
const rated = (id: string) => { try { return !!JSON.parse(localStorage.getItem("lg_stars") ?? "{}")[id]; } catch { return false; } };      // in this browser; its stars stay on the card so it can be changed
function drawScore(id: string) {
  const s = scoreOf(id), name = byId.get(id)!.name, mean = s.votes ? s.stars / s.votes : 0, n = s.comments ?? 0;
  for (const b of document.querySelectorAll<HTMLElement>(`[data-talk="${id}"]`)) {
    b.hidden = !live;
    if (b.dataset.of === "comments") { b.innerHTML = BUBBLE + (n || ""); b.title = "Comments"; b.setAttribute("aria-label", `${n ? many(n, "comment") : "Write a comment"}: ${name}`); }
    else { b.innerHTML = `<span class="five" style="--full:${mean * 20}%" aria-hidden="true">★★★★★</span><span>${s.votes ? `${mean.toFixed(1)} (${s.votes.toLocaleString("en")})` : "Rate"}</span>`; b.setAttribute("aria-label", `${s.votes ? `Rated ${mean.toFixed(1)} out of 5 by ${many(s.votes, "player")}` : "No ratings yet, rate it"}: ${name}`); }
  }
  for (const e of document.querySelectorAll<HTMLElement>(`[data-fault="${id}"]`)) e.hidden = !live;
  for (const e of document.querySelectorAll<HTMLElement>(`[data-trouble="${id}"]`)) e.hidden = !s.trouble;
  for (const e of document.querySelectorAll<HTMLElement>(`[data-players="${id}"]`)) e.textContent = live && s.players ? many(s.players, "player") : "";
  // Someone who has opened the game gets its stars right on the card, and can change them there later.
  const box = cards.get(id)!.querySelector<HTMLElement>(".mine")!;
  if (live && box.hidden && window.LG?.played().includes(id)) { box.hidden = false; box.innerHTML = `<span>${rated(id) ? "Your rating" : "How was it?"}</span><div></div>`; mountStars(box.lastElementChild as HTMLElement, id, box.firstElementChild as HTMLElement); }
}
function mountStars(box: HTMLElement, id: string, say: HTMLElement) {
  window.LG?.stars(box, id, byId.get(id)!.name, (r, give) => {
    if (r.error) { say.textContent = r.error === "play-first" ? (localStorage.getItem("lg_off") === "1" ? "This browser isn't counted, so it can't rate" : "Play it first, then rate it") : "That didn't save. Try again"; return; }
    scores = { ...scores, [id]: { ...scoreOf(id), stars: r.stars ?? 0, votes: r.votes ?? 0 } }; say.textContent = give ? "Thanks!" : "Rating removed"; drawScore(id);
  });
}
const drawAll = () => { for (const g of items) if (!g.soon) drawScore(g.id); };

/* ---------- order ---------- */
// One 5-star vote shouldn't beat forty votes averaging 4.6, so every game starts with three imaginary votes of 3.5.
const rank = (id: string) => { const s = scoreOf(id); return (s.stars + 3 * 3.5) / (s.votes + 3); };
/** A number from 0 to 1 that changes each day, different for every game. */
const luck = (id: string) => { let h = Math.floor(Date.now() / 864e5) | 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 2 ** 32; };
/** Popular = how many people opened it lately (fading over days) + how well it is rated.
    A game few have tried yet also gets a head start from the likes on its maker's post and a little daily luck, so newcomers are seen too. */
const popular = (g: Item) => { const s = scoreOf(g.id), untried = 20 / (20 + s.players); return Math.log(1 + (s.heat ?? 0)) + 1.2 * (rank(g.id) - 3.5) + untried * (1.5 * Math.log(1 + g.likes) / Math.log(10000) + 0.6 * luck(g.id)) + (g.at ? Math.max(0, 1 - (Date.now() / 1000 - g.at) / (7 * 86400)) : 0); };      // an added game gets a lift that fades over its first week
const sorted = (key: (g: Item) => number) => { const k = new Map(items.map(g => [g, key(g)])); return [...items].sort((a, b) => k.get(b)! - k.get(a)!); };
function order() {
  const newest = cat?.id === "new"; sortEl.options[0].textContent = newest ? "Newest" : "Popular";
  grid.append(...sorted(newest && !sortEl.value ? g => g.at ?? 0 : sortEl.value === "top" ? g => rank(g.id) : sortEl.value === "plays" ? g => scoreOf(g.id).players : popular).map(g => cards.get(g.id)!));
}

/* ---------- addresses: / everything, /g/<slug>/ one game first, /c/<slug>/ one category, and ?q= a search ---------- */
type Cat = typeof cats[number];
/** "New" fills itself with the ten games added last; every other category is what a game says about itself. */
const NEWEST = 10; let newest = new Set<Item>(), loaded = false;
const within = (g: Item, c: Cat) => c.id === "new" ? newest.has(g) : g.cats.includes(c.id);
let game: Item | undefined, cat: Cat | undefined, top: Item | undefined, slides: Item[] = [];      // top = the game whose page this is, which the list then leaves out
function readAddress() {
  const [, kind, slug] = location.pathname.split("/"), p = new URLSearchParams(location.search), old = p.get("cat");
  game = kind === "g" ? items.find(g => g.slug === slug && !g.soon) : undefined;
  cat = kind === "c" ? cats.find(c => c.slug === slug) : cats.find(c => c.id === old);      // ?cat= is how categories used to be shared
  qEl.value = p.get("q") ?? "";
}
const path = () => cat ? `/c/${cat.slug}/` : game ? `/g/${game.slug}/` : "/";
/** Keep the address in step, so what you see is what you share. */
function writeAddress(push: boolean) {
  const p = new URLSearchParams(location.search); p.delete("cat"); const q = qEl.value.trim(); if (q) p.set("q", q); else p.delete("q");
  const to = path() + (p.size ? `?${p}` : ""); if (to !== location.pathname + location.search) history[push ? "pushState" : "replaceState"](null, "", to);
}

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const wordsOf = (g: Item) => plain([g.name, g.description, g.words, ...g.tags, ...g.cats.map(c => cats.find(k => k.id === c)?.name ?? "")].join(" "));
const text = new Map(items.map(g => [g.id, wordsOf(g)]));
const catLink = (c: { slug: string; name: string }) => `<a href="${c.slug ? `/c/${c.slug}/` : "/"}" data-view="${c.slug}">${esc(c.name)}<small></small></a>`;
catsEl.innerHTML = `<div>${[{ slug: "", name: "All" }, ...cats.filter(c => !c.from)].map(catLink).join("")}</div><div><span>From</span>${cats.filter(c => c.from).map(catLink).join("")}</div>`;
/** On a phone the list is folded away behind a button that names the category you are in. */
const catOpen = $("cat-open"), fold = (open: boolean) => { catsEl.classList.toggle("open", open); catOpen.setAttribute("aria-expanded", String(open)); };
catOpen.onclick = () => fold(!catsEl.classList.contains("open"));

function drawHero() {
  hero.hidden = !!qEl.value.trim() && !cat; top = hero.hidden ? undefined : game; const was = slides.map(g => g.id).join(); slides = game || cat ? [] : sorted(popular).filter(g => g.big && g.slide !== false).slice(0, 5);
  if (cat) { const n = items.filter(g => within(g, cat!)).length; hero.className = "hero title"; hero.innerHTML = `<h2>${esc(cat.title)}</h2><p class="acts"><span>${n || loaded ? many(n, "game") : "Loading"}</span><button type="button" class="ghost" data-share="c/${cat.slug}/">${SHARE}Share this list</button></p>`; }
  else if (game) { hero.className = "hero"; hero.innerHTML = large(game); drawScore(game.id); }
  else if (was !== slides.map(g => g.id).join()) {
    const icon = (d: string) => `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    hero.className = "slides"; hero.innerHTML = `<div class="stack">${slides.map((g, i) => `<div class="hero slide" role="group" aria-label="${i + 1} of ${slides.length}">${large(g)}</div>`).join("")}</div>
      <div class="steps"><button type="button" data-step="-1" aria-label="Previous game">${icon("M12 4l-6 6 6 6")}</button>${slides.map((g, i) => `<button type="button" class="dotb" data-slide="${i}" aria-label="${esc(g.name)}"></button>`).join("")}<button type="button" data-step="1" aria-label="Next game">${icon("M8 4l6 6-6 6")}</button><button type="button" data-hold>${icon("M7 4v12M13 4v12").replace("<svg", '<svg class="on"')}${icon("M7 4l9 6-9 6z").replace("<svg", '<svg class="off"')}</button></div>`;
    for (const g of slides) drawScore(g.id); slide(0);
  }
  document.title = cat ? `${cat.title} · ${SITE_NAME}` : game ? `${game.name} · ${SITE_NAME}` : SITE_NAME;
}
/** One game shown large: on its own page, or as a slide. */
function large(pick: Item) {
  return `${playLink(pick, "pic", `${picture(pick, true)}<span class="disc" aria-hidden="true"></span>`).replace("<a ", '<a tabindex="-1" aria-hidden="true" ')}
      <div class="say">${game ? "" : `<p class="lead">Popular now</p>`}<h2>${esc(pick.name)}</h2><p>${esc(pick.description)}</p>${need(pick) ? `<p class="need">${esc(need(pick))}</p>` : ""}
      <p class="acts">${playLink(pick, "go", "Play")}<button type="button" class="ghost" data-share="g/${esc(pick.slug)}/">${SHARE}Share</button></p>
      <p class="by">${pick.by}${pick.host ? `<br>Opens ${esc(pick.host)} in a new tab` : ""}${game && pick.away ? `<br>Is this your game? <a href="/contact/?game=${encodeURIComponent(pick.slug)}">Change it or take it down</a>` : ""}</p>${talkButton(pick)}${numbers(pick)}</div>${game && pick.story ? `<div class="story"><h3>About this game</h3><p>${esc(pick.story)}</p></div>` : ""}`;
}
/* The most popular games take turns. They stop while someone points at them, uses them or has pressed pause, and never start for people who asked for less motion. */
let at = 0, turn = 0, held = matchMedia("(prefers-reduced-motion: reduce)").matches;
function slide(to: number) {
  at = (to + slides.length) % slides.length;
  hero.querySelectorAll<HTMLElement>(".slide").forEach((s, i) => { s.classList.toggle("on", i === at); s.inert = i !== at; });
  hero.querySelectorAll("[data-slide]").forEach((b, i) => { if (i === at) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  hold(held);
}
function hold(on: boolean) {
  held = on; const b = hero.querySelector("[data-hold]"); b?.classList.toggle("held", on); b?.setAttribute("aria-label", on ? "Play the slideshow" : "Pause the slideshow");
  clearTimeout(turn); if (!on && slides.length > 1) turn = window.setTimeout(function next() { if (document.hidden || hero.matches(":hover, :focus-within")) turn = window.setTimeout(next, 1500); else slide(at + 1); }, 6000);
}
hero.addEventListener("click", e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-step],[data-slide],[data-hold]"); if (!b) return;
  if (b.dataset.hold !== undefined) hold(!held); else { held = true; slide(b.dataset.slide ? +b.dataset.slide : at + +b.dataset.step!); }
});
let swipe: Touch | undefined;
hero.addEventListener("touchstart", e => { swipe = e.touches.length === 1 ? e.touches[0] : undefined; }, { passive: true });
hero.addEventListener("touchend", e => { const a = swipe, b = e.changedTouches[0]; if (!a || !slides.length) return; const x = b.clientX - a.clientX; if (Math.abs(x) > 45 && Math.abs(x) > 1.5 * Math.abs(b.clientY - a.clientY)) { held = true; slide(at + (x < 0 ? 1 : -1)); } }, { passive: true });
function filter() {
  const words = plain(qEl.value).split(/\s+/).filter(Boolean); let n = 0;
  for (const g of items) { const ok = g !== top && (!cat || within(g, cat)) && words.every(w => text.get(g.id)!.includes(w)); cards.get(g.id)!.hidden = !ok; if (ok) n++; }
  for (const a of catsEl.querySelectorAll("a")) { const c = cats.find(k => k.slug === a.dataset.view); const k = c ? items.filter(g => within(g, c)).length : items.length; a.lastElementChild!.textContent = String(k); a.hidden = !!c && c !== cat && !k;      // a category without games waits until it has one
    if (a.dataset.view === (cat?.slug ?? "")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
  $("cat-now").textContent = cat?.name ?? "All"; none.hidden = n > 0; none.textContent = n ? "" : loaded ? "No games match. Try another word or category." : "Loading games…";
}
let inNew = false;
const show = () => { if ((cat?.id === "new") !== inNew) { inNew = !inNew; order(); } drawHero(); filter(); };

/* ---------- clicks ---------- */
let toastTimer = 0;
function toast(s: string) { const t = $("toast"); t.textContent = s; t.classList.add("on"); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove("on"), 2600); }
async function share(to: string) {
  const link = `${/^(localhost|127\.)/.test(location.hostname) ? ORIGIN : location.origin}/${to}`, g = items.find(i => to === `g/${i.slug}/`);
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: g?.name ?? cat?.title ?? SITE_NAME, url: link }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(link); toast("Link copied"); } catch { prompt("Copy this link", link); }
}
let touched = false;      // once someone is looking around, fresh numbers must not move the cards under their finger
for (const ev of ["pointerdown", "keydown", "scroll"]) addEventListener(ev, () => { touched = true; }, { once: true, passive: true });
function opened(e: MouseEvent) { const a = (e.target as HTMLElement).closest<HTMLElement>("[data-play]"); if (!a || (e.type === "auxclick" && e.button !== 1)) return; const g = byId.get(a.dataset.play!)!; if (g.away) { window.LG?.opened(g.id); drawScore(g.id); } }      // for a game on another site, opening it is all we can count
document.addEventListener("auxclick", opened);
document.addEventListener("click", e => {
  const t = e.target as HTMLElement; opened(e);
  const s = t.closest<HTMLElement>("[data-share]"), k = t.closest<HTMLElement>("[data-talk]"), v = t.closest<HTMLElement>("[data-view]");
  if (s) share(s.dataset.share!);
  const f = t.closest<HTMLElement>("[data-fault]"); if (f) openReport(f.dataset.fault!, byId.get(f.dataset.fault!)!.name);
  if (k) { const g = byId.get(k.dataset.talk!)!; openTalk(g.id, g.name, (box, say) => mountStars(box, g.id, say), n => { scores = { ...scores, [g.id]: { ...scoreOf(g.id), comments: n } }; drawScore(g.id); }); }
  if (v && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); cat = cats.find(c => c.slug === v.dataset.view); game = undefined; qEl.value = ""; writeAddress(true); show(); if (catsEl.classList.contains("open")) { fold(false); catOpen.focus({ preventScroll: true }); } }
});
qEl.addEventListener("input", () => { writeAddress(false); show(); });
sortEl.addEventListener("change", order);
addEventListener("popstate", () => { readAddress(); show(); });
addEventListener("pageshow", e => { if (e.persisted) drawAll(); });      // back from one of our own games

try { scores = JSON.parse(localStorage.getItem("lg_scores") ?? "null"); } catch { /* fine */ }      // last visit's numbers give the right order straight away
readAddress(); order(); const later = /^\/g\/\d+-/.test(location.pathname);      // a game someone added: wait for the list below
if (!later) writeAddress(false); show(); drawAll();
fetch("/api/games").then(r => r.json()).then((list: Extra[]) => {
  const seen = [...slides, game].filter(Boolean).map(g => g!.id), again = list.some(e => e.edit && seen.includes(e.id));      // the big picture shows one that changed
  for (const e of list) { if (e.edit) { change(e); continue; } const g = extra(e); if (byId.has(g.id)) continue; items.push(g); byId.set(g.id, g); text.set(g.id, wordsOf(g)); grid.insertAdjacentHTML("beforeend", card(g)); cards.set(g.id, grid.lastElementChild as HTMLElement); drawScore(g.id); }
  loaded = true; newest = new Set(items.filter(g => g.at).sort((a, b) => b.at! - a.at!).slice(0, NEWEST));
  if (again) { slides = []; if (game) readAddress(); } if (later && !cat) readAddress(); if (list.length && (!touched || later || again || cat?.id === "new")) { order(); show(); } else filter();
}).catch(() => { loaded = true; show(); /* our own list still works */ });

/* ---------- people here now, all visitors, and their countries. "–" until the database is connected ---------- */
const names = "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (c: string) => { if (c === "XX") return "elsewhere"; try { return names?.of(c) ?? c; } catch { return c; } };
let near: number | null = null, playing = 0;      // people on this page from the live connection, and people inside our own games from the counter
const drawNow = () => { if (near !== null) $("n-now").textContent = (near + playing).toLocaleString("en"); };
async function refreshLive() {
  try {
    const d = await fetch("/api/stats", { cache: "no-store" }).then(r => r.json()) as { live: { total: number; games: Record<string, number> } | null; visitors?: { total: number; countries: { country: string; n: number }[] }; games?: Record<string, Score> };
    if (!d.live) return;
    playing = Object.entries(d.live.games).reduce((a, [k, n]) => a + (k === "lobby" ? 0 : n), 0); if (near === null) $("n-now").textContent = d.live.total.toLocaleString("en"); else drawNow();
    if (d.visitors) {
      $("n-total").textContent = d.visitors.total.toLocaleString("en"); const all = d.visitors.countries, list = [...all.filter(c => c.country !== "XX"), ...all.filter(c => c.country === "XX")], from = (n: number) => { const top = list.slice(0, n), rest = d.visitors!.total - top.reduce((a, c) => a + c.n, 0); return top.map(c => `${countryName(c.country)} ${c.n.toLocaleString("en")}`).join(", ") + (rest > 0 ? `, other countries ${rest.toLocaleString("en")}` : ""); };
if (list.length) { $("top3").textContent = `: ${from(3)}`; $("where").textContent = `Visitors so far: ${from(30)}.`; }
    }
    for (const g of items) { if (g.soon || g.away) continue; const el = cards.get(g.id)!.querySelector<HTMLElement>(".badge")!, n = d.live.games[g.id] ?? 0; el.hidden = n === 0; el.textContent = `${n} playing now`; }
    if (!live && d.games) {
      live = true; scores = d.games; $("sort-row").hidden = false; if (!touched) { order(); show(); } drawAll();
      try { localStorage.setItem("lg_scores", JSON.stringify(scores)); } catch { /* fine */ }
    }
  } catch { /* offline or no backend: leave the dashes */ }
}
addEventListener("DOMContentLoaded", refreshLive);      // after hub.js, which draws the stars
setInterval(() => { if (!document.hidden) refreshLive(); }, 180000);
addEventListener("DOMContentLoaded", () => startChat(n => { near = n; drawNow(); }));
