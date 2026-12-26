// "Report a problem" for one game: one tap, nothing to type.
const KIND: [string, string][] = [["opens", "It doesn't open"], ["works", "It opens but doesn't work"], ["asks", "It asks for money or a login"], ["unfit", "It's not suitable here"]];
const WHY: Record<string, string> = { "play-first": "Press Play first. If it doesn't work, come back here and tell us.", enough: "You've reported a lot today. Thank you! Come back tomorrow for more." };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export function openReport(game: string, title: string) {
  const LG = window.LG!, box = el("dialog", "talkbox"), head = el("header"), left = el("div"), h = el("h2", "", "Report a problem"), sum = el("p", "sum", title), x = el("button", "x", "×"), list = el("div", "faults"), say = el("p", "say");
  h.id = "fault-title"; box.setAttribute("aria-labelledby", h.id); say.setAttribute("role", "status"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => box.close(); left.append(h, sum); head.append(left, x);
  const send = async (kind: string) => {
    list.querySelectorAll("button").forEach(b => { b.disabled = true; });
    const r = await LG.post("/api/fault", { vid: LG.vid, game, kind }).then(r => r.json() as Promise<{ error?: string }>).catch(() => ({ error: "offline" }));
    list.querySelectorAll("button").forEach(b => { b.disabled = false; });
    if (r.error) { say.textContent = WHY[r.error] ?? "That didn't send. Try again."; return; }
    if (!kind) { choose(); say.textContent = "Taken back."; return; }
    const undo = el("button", "", "Tapped by mistake? Take it back"); undo.type = "button"; undo.onclick = () => send(""); list.replaceChildren(undo); say.textContent = "Thanks, we'll check this game."; undo.focus();
  };
  const choose = () => list.replaceChildren(...KIND.map(([k, t]) => { const b = el("button", "", t); b.type = "button"; b.onclick = () => send(k); return b; }));
  choose(); box.append(head, list, say); document.body.append(box); box.addEventListener("close", () => box.remove()); box.addEventListener("click", e => { if (e.target === box) box.close(); }); box.showModal(); x.focus();
}
