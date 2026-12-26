// The live connection: how many people are here now, and the chat box in the corner. Without a connection the box stays away and the page works as before.
interface Msg { id: number; who: string; name: string; text: string; host: number; at: number }
interface In { t: string; you?: string; on?: boolean; online?: number; list?: Msg[]; n?: number; m?: Msg; id?: number; of?: string; why?: string }
const WHY: Record<string, string> = { link: "Links aren't allowed in chat.", contact: "Don't share phone numbers, emails or accounts here.", rude: "Please say it in a kinder way.", slow: "Not so fast. Try again in a few seconds.", again: "You just posted that.", muted: "You can't post for a while, because messages were reported.", closed: "The chat is closed right now.", name: "Pick another nickname.", bad: "Write something first.", gone: "That message is already gone.", read: "You can read along, but posting doesn't work through a VPN." };
const COLORS = ["#0b6b8a", "#8a2b6b", "#3d6b0b", "#9a4a00", "#4a3fb0", "#a02c3c", "#0a6e55", "#6b5200"];
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const button = (cls: string, text: string, act: () => void) => { const b = el("button", cls, text); b.type = "button"; b.onclick = act; return b; };
const keep = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k) ?? ""; localStorage.setItem(k, v); } catch { /* private window */ } return ""; };
const ago = (at: number) => { const s = Date.now() / 1000 - at; return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h`; };

/** `online` gets the number of people here whenever it changes, or null when the connection is lost. */
export function startChat(online: (n: number | null) => void) {
  const LG = window.LG; if (!LG || !("WebSocket" in window)) return;
  let ws: WebSocket | undefined, wait = 5000, you = "", on = false, here = 0, open = false, list: Msg[] = [], tapped = 0, sent = false, beat = 0;
  const hidden = new Set(keep("lg_hide").split(",").filter(Boolean)), told = new Set(keep("lg_told").split(",").filter(Boolean));      // people hidden here, and messages reported from here

  const root = el("section", "lc"), pill = button("lc-pill", "", () => show(true)), box = el("div", "lc-box"), rows = el("div", "lc-l"), foot = el("div", "lc-f"), say = el("p", "lc-warn"), count = el("small");
  root.setAttribute("aria-label", "Chat"); root.hidden = true; box.hidden = true; rows.setAttribute("role", "log"); rows.tabIndex = 0; rows.setAttribute("aria-label", "Messages"); say.setAttribute("role", "status");
  const head = el("div", "lc-h"), x = button("lc-x", "×", () => show(false)); x.setAttribute("aria-label", "Close chat"); head.append(el("b", "", "Arcade chat"), count, x);
  const rule = el("p", "lc-rule", "Be kind. No links or personal details. "), more = el("a", "", "Rules"); more.href = "/terms/"; rule.append(more);
  const field = (label: string, max: number, hint = "") => { const i = el("input"); i.maxLength = max; i.placeholder = hint; i.setAttribute("aria-label", label); i.autocomplete = "off"; return i; };
  const submit = (text: string) => { const b = el("button", "lc-btn", text); b.type = "submit"; return b; };

  const post = (o: object) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); else say.textContent = "Connecting again. Try in a moment."; };
  // Below the messages there is one thing at a time: writing, or changing your name.
  let nick = keep("lg_nick");
  const write = el("form"), text = field("Your message", 200, "Say something"), line = el("div", "lc-row"), who = el("p", "lc-who"), whoName = el("b"); text.enterKeyHint = "send"; line.append(text, submit("Send"));
  who.append("Your name: ", whoName, button("lc-link", "Change", () => turn("name"))); write.append(line, who);
  write.onsubmit = e => { e.preventDefault(); say.textContent = ""; if (!text.value.trim()) return; sent = true; post({ t: "say", name: nick, text: text.value }); };

  const labelled = (name: string, c: HTMLElement) => { const l = el("label", "", name); c.removeAttribute("aria-label"); l.append(c); return l; };
  const naming = el("form"), name = field("Nickname", 16), nameRow = el("div", "lc-row");
  nameRow.append(submit("Save"), button("lc-btn lc-plain", "Cancel", () => turn("write"))); naming.append(labelled("Nickname, not your real name", name), nameRow);
  naming.onsubmit = e => { e.preventDefault(); nick = name.value.trim(); keep("lg_nick", nick); turn("write"); };

  function turn(to: "write" | "name", focus = true) {
    say.textContent = ""; if (to === "name") name.value = nick; whoName.textContent = nick || `Guest ${you.slice(0, 4)}`;
    foot.replaceChildren(say, to === "name" ? naming : write); if (focus) (to === "name" ? name : text).focus();
  }
  // A closed chat shows the newest message in a bubble for a few seconds, each message once. Closing the bubble with × stops them for this visit; the button still counts.
  const bubble = el("div", "lc-peek"), peekBody = button("lc-say", "", () => show(true)), peekX = button("lc-x", "×", () => { calm = true; peekOff(); pill.focus({ preventScroll: true }); });
  let calm = false, peeked = 0, peekEnd = 0, away = 0; bubble.hidden = true; peekX.setAttribute("aria-label", "Stop showing new messages here"); bubble.append(peekBody, peekX);
  function peekOff() { clearTimeout(peekEnd); bubble.hidden = true; peeked = 0; }
  function peek() {
    const m = unread().pop(); if (!m || calm || open || !on || document.hidden || m.id <= Number(keep("lg_peek")) || Date.now() / 1000 - m.at > 1800) return;
    keep("lg_peek", String(m.id)); peeked = m.id; peekBody.replaceChildren(el("b", "", m.host ? "Livgame ✓" : m.name), el("span", "", m.text)); bubble.hidden = true; void bubble.offsetWidth; bubble.hidden = false;
    clearTimeout(peekEnd); const end = () => { if (bubble.matches(":hover,:focus-within")) peekEnd = window.setTimeout(end, 2000); else peekOff(); }; peekEnd = window.setTimeout(end, 9000);
  }
  /** In another tab: "(2)" in front of the page's title. */
  const title = () => { document.title = (away ? `(${away}) ` : "") + document.title.replace(/^\(\d+\) /, ""); };
  box.append(head, rule, rows, foot); root.append(bubble, pill, box); document.body.append(root); turn("write", false);

  function row(m: Msg) {
    const e = el("div", m.who === you ? "lc-m lc-me" : "lc-m"), top = el("p", "lc-w"), b = el("b", "", m.host ? "Livgame ✓" : m.name); b.style.color = m.host ? "" : COLORS[parseInt(m.who.slice(0, 4), 16) % COLORS.length] ?? "";
    top.append(b, el("i", "", ago(m.at)));
    if (!m.host) { const d = button("lc-more", "⋯", () => { tapped = tapped === m.id ? 0 : m.id; draw(); }); d.setAttribute("aria-label", `Options for the message by ${m.name}`); d.dataset.of = String(m.id); d.setAttribute("aria-expanded", String(tapped === m.id)); top.append(d); } e.append(top);
    if (m.text) e.append(el("p", "lc-t", m.text));
    if (tapped === m.id) {
      const o = el("div", "lc-menu"); if (m.who === you) o.append(button("", "Delete", () => post({ t: "delete", id: m.id })));
      else o.append(button("", "Report", () => { sent = false; post({ t: "report", id: m.id }); tapped = 0; told.add(String(m.id)); keep("lg_told", [...told].slice(-200).join(",")); draw(); say.textContent = "Thanks. You won't see that message again."; }), button("", "Hide this person", () => { hidden.add(m.who); keep("lg_hide", [...hidden].slice(-200).join(",")); tapped = 0; draw(); }));
      e.append(o);
    }
    return e;
  }
  const seen = () => list.filter(m => !hidden.has(m.who) && !told.has(String(m.id)));
  const unread = () => { const last = Number(keep("lg_chat")) || 0; return seen().filter(m => m.id > last && m.who !== you); };
  function draw(down = false) {
    root.hidden = !on; const l = seen(), last = Number(keep("lg_chat")) || 0, fresh = unread().length; if (peeked && (open || !l.some(m => m.id === peeked))) peekOff(); count.textContent = `${here} online`;
    pill.hidden = open; box.hidden = !open; pill.classList.toggle("lc-new", fresh > 0); pill.replaceChildren(el("span", "lc-dot"), fresh ? `${fresh > 9 ? "9+" : fresh} new message${fresh > 1 ? "s" : ""}` : `${here} online · Chat`); pill.setAttribute("aria-label", `Open chat, ${here} online${fresh ? `, ${fresh} new` : ""}`);
    if (!open) return; const low = down || !rows.childElementCount || rows.scrollHeight - rows.scrollTop - rows.clientHeight < 40;
    const held = rows.contains(document.activeElement) && document.activeElement !== rows, on1 = (document.activeElement as HTMLElement).dataset.of ?? String(tapped);
    rows.replaceChildren(...(l.length ? l.map(row) : [el("p", "lc-none", "No messages yet. Say hello! Messages disappear after a day.")])); if (held) (rows.querySelector<HTMLElement>(`[data-of="${on1}"]`) ?? rows).focus({ preventScroll: true }); if (low) rows.scrollTop = rows.scrollHeight;      // drawing again must not lose the keyboard's place
    if (l.length) keep("lg_chat", String(Math.max(last, l[l.length - 1].id)));
  }
  function show(yes: boolean) { open = yes; turn("write", false); draw(true); if (yes) { if (matchMedia("(pointer:fine)").matches) text.focus(); else x.focus({ preventScroll: true }); } else pill.focus({ preventScroll: true }); }
  root.addEventListener("keydown", e => { if (e.key === "Escape" && open) show(false); });
  // Keep the box above a phone's keyboard.
  const lift = () => { const v = window.visualViewport!; root.style.setProperty("--up", `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); root.style.setProperty("--tall", `${v.height}px`); }; window.visualViewport?.addEventListener("resize", lift); window.visualViewport?.addEventListener("scroll", lift);

  function got(d: In) {
    if (d.t === "hello") { you = d.you!; on = d.on!; here = d.online!; list = d.list!; wait = 5000; whoName.textContent = nick || `Guest ${you.slice(0, 4)}`; draw(true); peek(); online(here); }
    else if (d.t === "online") { here = d.n!; draw(); online(here); }
    else if (d.t === "msg") { list = [...list.filter(m => m.id !== d.m!.id), d.m!].slice(-80); draw(d.m!.who === you); if (d.m!.who !== you && seen().includes(d.m!)) { if (document.hidden) { away++; title(); } peek(); } }
    else if (d.t === "gone") { list = list.filter(m => m.id !== d.id); draw(); }
    else if (d.t === "open") { on = d.on!; list = d.list ?? []; if (!on) open = false; draw(); }
    else if (d.t === "ok" && d.of === "say" && sent) { text.value = ""; sent = false; }
    else if (d.t === "no") { if (d.why === "name") turn("name"); say.textContent = WHY[d.why!] ?? "That didn't work. Try again."; }
  }
  function connect() {
    if (ws && ws.readyState < 2) return; const quiet = keep("lg_off") === "1" ? "&quiet=1" : "", w = ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/chat?vid=${LG!.vid}${quiet}`);
    w.onmessage = e => { if (e.data !== "pong") try { got(JSON.parse(e.data as string)); } catch { /* not for us */ } };
    w.onclose = () => { if (w !== ws) return; clearInterval(beat); online(null); if (!open) root.hidden = true; if (!document.hidden) setTimeout(connect, wait + Math.random() * 3000); wait = Math.min(wait * 2, 600000); };      // slower each time, so a full room is left in peace
    clearInterval(beat); beat = window.setInterval(() => { if (w.readyState === 1) w.send("ping"); if (open && !document.hidden && !tapped) draw(); }, 60000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (away) { away = 0; title(); } peek(); } if (!document.hidden && (!ws || ws.readyState > 1)) { wait = 5000; connect(); } });
  addEventListener("pagehide", () => ws?.close()); addEventListener("pageshow", e => { if (e.persisted) connect(); });
  connect();
}
