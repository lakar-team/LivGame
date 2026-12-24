// The comments panel of one game. It stays closed until someone asks for it, so the main page is about the games.
interface One { id: number; kind: string; name: string; body: string; at: number; mine: number }
const KIND: Record<string, string> = { like: "Liked it", dislike: "Didn't like it", idea: "Feedback" };
const WHY: Record<string, string> = { "play-first": "Play it first, then tell us what you thought.", link: "Links aren't allowed in comments.", enough: "That's all for today. Come back tomorrow.", bad: "Write a few words first." };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const ago = (at: number) => { const s = Date.now() / 1000 - at, f = new Intl.RelativeTimeFormat("en", { numeric: "auto" }); return s < 60 ? "just now" : s < 3600 ? f.format(-Math.round(s / 60), "minute") : s < 86400 ? f.format(-Math.round(s / 3600), "hour") : f.format(-Math.round(s / 86400), "day"); };

/** Opens the panel. `rate` fills in the stars; `changed` gets the new number of comments. */
export function openTalk(game: string, title: string, rate: (box: HTMLElement, say: HTMLElement) => void, changed: (n: number) => void) {
  const LG = window.LG!, box = el("dialog", "talkbox"), sum = el("p", "sum"), list = el("div", "list"), say = el("p", "say"); say.setAttribute("role", "status");
  const x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => box.close();
  const head = el("header"), left = el("div"), h = el("h2", "", title); h.id = "talk-title"; box.setAttribute("aria-labelledby", h.id); left.append(h, sum); head.append(left, x);

  const mine = el("div", "mine"), ask1 = el("span", "", "Your rating"), stars = el("div"); mine.append(ask1, stars); rate(stars, ask1);
  const form = el("form"), set = el("fieldset"); set.append(el("legend", "", "Played it? Tell others what you thought"));
  for (const [k, t] of Object.entries(KIND)) { const l = el("label", "", t), i = el("input"); i.type = "radio"; i.name = "kind"; i.value = k; i.required = true; l.prepend(i); set.append(l); }
  const text = el("textarea"); text.maxLength = 300; text.required = true; text.placeholder = "What worked, what didn't?"; text.setAttribute("aria-label", "Your comment");
  const name = el("input"); name.maxLength = 24; name.placeholder = "Name (optional)"; name.setAttribute("aria-label", "Your name, optional"); try { name.value = localStorage.getItem("lg_name") ?? ""; } catch { /* fine */ }
  const send = el("button", "send", "Post"), last = el("div", "last"); last.append(name, send); form.append(set, text, last, say);
  box.append(head, mine, list, form); document.body.append(box); box.addEventListener("close", () => box.remove()); box.addEventListener("click", e => { if (e.target === box) box.close(); }); box.showModal(); x.focus();

  const ask = (body: object) => LG.post("/api/comments", { vid: LG.vid, ...body }).then(r => r.json() as Promise<{ error?: string }>).catch(() => ({ error: "offline" }));
  const load = async () => {
    try {
      const d = await fetch(`/api/comments?game=${encodeURIComponent(game)}`, { headers: { "x-vid": LG.vid }, cache: "no-store" }).then(r => r.json()) as { sum: Record<string, number>; list: One[] };
      const n = (k: string) => d.sum[k] ?? 0, total = n("like") + n("dislike") + n("idea"); sum.textContent = total ? `${n("like")} liked it · ${n("dislike")} didn't · ${n("idea")} feedback` : ""; changed(total);
      list.replaceChildren(...(d.list.length ? d.list.map(row) : [el("p", "sum", "No comments yet. Be the first.")]));
    } catch { list.replaceChildren(el("p", "sum", "Couldn't load the comments. Close this and try again.")); }
  };
  const row = (c: One) => {
    const e = el("div", "one"), m = el("div", "meta"), b = el("button", "", c.mine ? "Delete" : "Report"); b.type = "button"; m.append(el("b", "", c.name), el("span", "", KIND[c.kind] ?? ""), el("span", "", ago(c.at)), b); e.append(m, el("p", "", c.body));
    b.onclick = async () => { b.disabled = true; const r = await ask(c.mine ? { remove: c.id } : { report: c.id }); if (r.error && r.error !== "gone") { b.disabled = false; b.textContent = "Try again"; } else if (c.mine) load(); else b.textContent = "Reported"; }; return e;
  };
  form.onsubmit = async e => {
    e.preventDefault(); send.disabled = true; say.textContent = ""; const r = await ask({ game, kind: new FormData(form).get("kind"), text: text.value, name: name.value }); send.disabled = false;
    if (r.error) { say.textContent = WHY[r.error] ?? "That didn't post. Try again."; return; }
    try { localStorage.setItem("lg_name", name.value.trim()); } catch { /* fine */ } text.value = ""; say.textContent = "Posted. Thanks!"; await load(); list.scrollTop = 0;
  };
  load();
}
