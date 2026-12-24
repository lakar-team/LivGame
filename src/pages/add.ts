// /add/: paste a link, the rest is filled in from the game's own page, check it, send it.
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const f = $<HTMLFormElement>("f"), rest = $("rest"), found = $("found"), say = $("say"), send = f.querySelector<HTMLButtonElement>(".go")!;
const field = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
const chosen = () => [...f.querySelectorAll<HTMLInputElement>("[name=cats]:checked")].map(i => i.value);
let pic = "", ownPic = false, last = "", run = 0; const typed = new Set<string>();      // what people typed themselves is never overwritten

/* ---------- the picture: cut to 16:9, at most 1200 wide, always a JPEG of about 100 KB or less so the database lasts ---------- */
async function shrink(src: Blob): Promise<string> {
  const b = await createImageBitmap(src); if (b.width < 200 || b.height < 110) throw new Error("small");
  const k = 16 / 9, w = Math.min(b.width, b.height * k), h = w / k, c = document.createElement("canvas"), x = c.getContext("2d")!; let d = "";
  for (const [max, q] of [[1200, .8], [1200, .68], [1000, .68], [1000, .55], [800, .55], [640, .5]]) {      // the first that is small enough
    const W = Math.min(max, Math.round(w)); c.width = W; c.height = Math.round(W / k); x.imageSmoothingQuality = "high"; x.fillStyle = "#17181c"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, 0, 0, c.width, c.height);
    d = c.toDataURL("image/jpeg", q); if (d.length < 135_000) break;
  }
  return d;
}
const input = $<HTMLInputElement>("pic"), picSay = $("picsay");
async function use(file?: File | null) {
  if (!file || rest.hidden) return; try { pic = await shrink(file); ownPic = true; picSay.textContent = ""; } catch { picSay.textContent = "That picture didn't work. Try a JPG or PNG at least 200 pixels wide."; } input.value = ""; draw();
}
const imageIn = (d: DataTransfer | null) => [...d?.files ?? []].find(x => x.type.startsWith("image/"));
input.addEventListener("change", () => use(input.files?.[0]));
addEventListener("paste", e => { const i = imageIn(e.clipboardData); if (i) { e.preventDefault(); use(i); } });
addEventListener("dragover", e => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
addEventListener("drop", e => { if (e.dataTransfer?.files.length) { e.preventDefault(); use(imageIn(e.dataTransfer)); } });

/* ---------- the card, as it will look on the main page ---------- */
function draw() {
  const el = (t: string, c: string, s = "") => { const e = document.createElement(t); e.className = c; e.textContent = s; return e; }, name = field("name").value.trim() || "Your game", cover = el("button", "cover") as HTMLButtonElement, label = pic ? "Change picture" : "Add a picture"; cover.type = "button"; cover.onclick = () => input.click(); cover.setAttribute("aria-label", label); $("picbtn").textContent = label;
  if (pic) { const i = new Image(); i.src = pic; i.alt = ""; cover.append(i); } else cover.append(el("span", "noimg", name)); cover.append(el("span", "swap", label), el("span", "disc"));
  const card = el("article", "card"); card.append(cover, el("h3", "", name), el("p", "about", field("about").value), el("p", "by", field("maker").value ? `By ${field("maker").value}` : "")); const focused = $("card").contains(document.activeElement); $("card").replaceChildren(card); if (focused) cover.focus();
  $("left").textContent = `${160 - field("about").value.length} letters left`;
}

/* ---------- reading the link ---------- */
async function look() {
  const url = field("url").value.trim(); if (url === last || !/\w\.\w/.test(url)) return; last = url; const me = ++run; found.textContent = "Looking at the game's page…";
  let d: { url?: string; name?: string; about?: string; image?: string | null; error?: string };
  try { d = await window.LG!.post("/api/look", { url }).then(r => r.json()); } catch { d = { error: "unreachable" }; } if (me !== run) return;
  if (d.error === "address") { found.textContent = "That doesn't look like a web address. It should start with https://"; last = ""; return; }
  if (d.error === "here") { found.textContent = "That's a page on this site. Paste the link to the game itself."; return; }
  rest.hidden = false; $("look").hidden = false;
  if (!d.error) { if (d.name && !typed.has("name")) field("name").value = d.name; if (d.about && !typed.has("about")) field("about").value = d.about; if (!ownPic) { pic = ""; if (d.image) try { pic = await shrink(await (await fetch(d.image)).blob()); } catch { /* they can choose one */ } } }
  if (me !== run) return; found.textContent = d.error ? "We couldn't read that page, so please fill this in yourself." : pic || ownPic ? "Found it. Check the details and change anything you like." : "Found it, but without a picture. You can add one here."; draw();
}
field("url").addEventListener("change", look); field("url").addEventListener("paste", () => setTimeout(look));
f.addEventListener("input", e => {
  const t = e.target as HTMLInputElement; if (t.name && t.name !== "url") typed.add(t.name); t.removeAttribute("aria-invalid");
  if (t.name === "cats" && chosen().length > 3) { t.checked = false; say.textContent = "Pick up to 3 kinds."; } if (!rest.hidden) draw();
});

/* ---------- sending ---------- */
const WHY: Record<string, string> = { off: "Adding games only works on the live site, not on this preview.", already: "That game is already here, or waiting to be checked.", enough: "That's 30 games in one day, which is the limit. Please try again tomorrow.", full: "A lot of games are waiting to be checked right now. Please try again in a few days.", address: "The link to the game isn't a web address we can use. It should start with https://", link: "The link to the maker isn't a web address we can use.", picture: "That picture didn't work. Try another one.", missing: "Please fill in the name, the description, and who made it." };
f.addEventListener("submit", async e => {
  e.preventDefault(); if (rest.hidden) { last = ""; look(); return; } say.textContent = "";
  const bad = ([["url", 4], ["name", 2], ["about", 10], ["maker", 2]] as const).find(([n, min]) => field(n).value.trim().length < min);
  if (bad) { const i = field(bad[0]); i.setAttribute("aria-invalid", "true"); i.focus(); say.textContent = bad[0] === "about" ? "Write a short description of the game." : WHY.missing; return; }
  if (!chosen().length) { f.querySelector<HTMLInputElement>("[name=cats]")!.focus(); say.textContent = "Pick at least one kind of game, so people can find it."; return; }
  const role = f.querySelector<HTMLInputElement>("[name=role]:checked")?.value; if (!role) { f.querySelector<HTMLInputElement>("[name=role]")!.focus(); say.textContent = "Please tell us if it's your game or one you found."; return; }
  if (!field("agree").checked) { field("agree").focus(); say.textContent = "Please tick the box about the terms."; return; }
  send.disabled = true; const v = (n: string) => field(n).value.trim();
  const r: { ok?: boolean; error?: string } = await window.LG!.post("/api/add", { vid: window.LG!.vid, url: v("url"), name: v("name"), about: v("about"), story: v("story"), maker: v("maker"), link: v("link"), cats: chosen(), contact: v("contact"), pic, role, agree: true }).then(r => r.json()).catch(() => ({ error: "offline" }));
  send.disabled = false; if (!r.ok) { say.textContent = WHY[r.error ?? ""] ?? "That didn't send. Check your connection and try again."; return; }
  const done = document.createElement("div"), h = document.createElement("h2"), p = document.createElement("p"), again = document.createElement("a"); done.className = "form"; done.tabIndex = -1;
  h.textContent = `Thanks! ${v("name")} is in the queue.`; p.className = "lead2"; p.textContent = "We look at every game before it goes up. Come back to this page in the same browser to see when yours is live."; again.href = "/add/"; again.textContent = "Add another game"; done.append(h, p, again); f.replaceWith(done); $("look").hidden = true; done.focus(); mine();
});

/* ---------- games added from this browser ---------- */
async function mine() {
  try {
    const d = await fetch("/api/add", { headers: { "x-vid": window.LG!.vid }, cache: "no-store" }).then(r => r.json()) as { list?: { name: string; state: string; slug: string }[] }; if (!d.list?.length) return;
    $("mine").replaceChildren(...d.list.map(g => { const li = document.createElement("li"), b = document.createElement("b"); b.textContent = g.name; li.append(b); if (g.slug) { const a = document.createElement("a"); a.href = `/g/${g.slug}/`; a.textContent = "Live. See its page"; li.append(a); } else li.append(g.state === "new" ? "Waiting to be checked" : "Not listed"); return li; })); $("yours").hidden = false;
  } catch { /* fine */ }
}
addEventListener("DOMContentLoaded", () => { mine(); look(); });      // a link may have been pasted before this script was ready
export {};
