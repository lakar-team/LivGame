// The live connection: how many people are here now, and the chat box in the corner. Without a connection the box stays away and the page works as before.
interface Msg { id: number; who: string; name: string; text: string; game: string; host: number; at: number }
interface Pick { id: string; name: string; href: string; away: boolean; img?: string; soon: boolean; cats: string[] }
interface In { t: string; you?: string; on?: boolean; online?: number; list?: Msg[]; n?: number; m?: Msg; id?: number; of?: string; why?: string }
const WHY: Record<string, string> = { link: "Links aren't allowed in chat.", contact: "Don't share phone numbers, emails or accounts here.", rude: "Please say it in a kinder way.", slow: "Not so fast. Try again in a few seconds.", again: "You just posted that.", muted: "You can't post for a while, because messages were reported.", closed: "The chat is closed right now.", name: "Pick another nickname.", bad: "Write something first.", gone: "That message is already gone.", read: "You can read along, but posting doesn't work through a VPN." };
const COLORS = ["#0b6b8a", "#8a2b6b", "#3d6b0b", "#9a4a00", "#4a3fb0", "#a02c3c", "#0a6e55", "#6b5200"];
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const button = (cls: string, text: string, act: () => void) => { const b = el("button", cls, text); b.type = "button"; b.onclick = act; return b; };
const keep = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k) ?? ""; localStorage.setItem(k, v); } catch { /* private window */ } return ""; };
const ago = (at: number) => { const s = Date.now() / 1000 - at; return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h`; };

/** `online` gets the number of people here whenever it changes, or null when the connection is lost. `games` is the list for "Find players". */
export function startChat(games: () => Pick[], online: (n: number | null) => void) {
  const LG = window.LG; if (!LG || !("WebSocket" in window)) return;
  let ws: WebSocket | undefined, wait = 5000, you = "", on = false, here = 0, open = false, list: Msg[] = [], tapped = 0, sent: "" | "say" | "find" = "", beat = 0;
  const hidden = new Set(keep("lg_hide").split(",").filter(Boolean)), told = new Set(keep("lg_told").split(",").filter(Boolean));      // people hidden here, and messages reported from here

  const root = el("section", "lc"), pill = button("lc-pill", "", () => show(true)), box = el("div", "lc-box"), rows = el("div", "lc-l"), say = el("p", "lc-warn"), form = el("form", "lc-f"), text = el("input"), name = el("input"), finder = el("div", "lc-pick"), count = el("small");
  root.setAttribute("aria-label", "Chat"); root.hidden = true; box.hidden = true; finder.hidden = true; rows.setAttribute("role", "log"); rows.tabIndex = 0; rows.setAttribute("aria-label", "Messages"); say.setAttribute("role", "status");
  const head = el("div", "lc-h"), x = button("lc-x", "×", () => show(false)); x.setAttribute("aria-label", "Close chat"); head.append(el("b", "", "Arcade chat"), count, x);
  text.maxLength = 200; text.placeholder = "Say something"; text.setAttribute("aria-label", "Your message"); text.autocomplete = "off"; text.enterKeyHint = "send";
  name.maxLength = 16; name.placeholder = "Nickname, not your real name"; name.setAttribute("aria-label", "Your nickname"); name.autocomplete = "off"; name.value = keep("lg_nick"); name.onchange = () => keep("lg_nick", name.value.trim());
  const go = el("button", "lc-btn", "Send"), line = el("div"), second = el("div"); go.type = "submit"; line.append(text, go);
  second.append(name, button("lc-find", "Find players", () => { finder.hidden = !finder.hidden; if (!finder.hidden) fill(); }));
  form.append(say, finder, line, second); const rule = el("p", "lc-rule", "Be kind. No links or personal details. Messages disappear after a day. "), more = el("a", "", "Rules"); more.href = "/terms/"; rule.append(more);
  box.append(head, rule, rows, form); root.append(pill, box); document.body.append(root);

  const post = (o: object) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); else say.textContent = "Connecting again. Try in a moment."; };
  form.onsubmit = e => { e.preventDefault(); say.textContent = ""; if (!text.value.trim()) return; keep("lg_nick", name.value.trim()); sent = "say"; post({ t: "say", name: name.value, text: text.value }); };
  function fill() {
    const s = el("select"), all = games().filter(g => !g.soon).sort((a, b) => a.name.localeCompare(b.name)); s.setAttribute("aria-label", "Game");
    for (const [label, l] of [["Made for playing together", all.filter(g => g.cats.includes("friends"))], ["Other games", all.filter(g => !g.cats.includes("friends"))]] as const) { const g = el("optgroup"); g.label = label; g.append(...l.map(k => { const o = el("option", "", k.name); o.value = k.id; return o; })); if (l.length) s.append(g); }
    finder.replaceChildren(s, button("lc-btn", "Post", () => { say.textContent = ""; sent = "find"; post({ t: "find", name: name.value, game: s.value, text: text.value }); })); s.focus();
  }

  function row(m: Msg) {
    const e = el("div", m.who === you ? "lc-m lc-me" : "lc-m"), top = el("p", "lc-w"), b = el("b", "", m.host ? "Livgame ✓" : m.name), game = m.game ? games().find(g => g.id === m.game) : undefined; b.style.color = m.host ? "" : COLORS[parseInt(m.who.slice(0, 4), 16) % COLORS.length] ?? "";
    top.append(b, el("i", "", ago(m.at)));
    if (!m.host) { const d = button("lc-more", "⋯", () => { tapped = tapped === m.id ? 0 : m.id; draw(); }); d.setAttribute("aria-label", `Options for the message by ${m.name}`); d.dataset.of = String(m.id); d.setAttribute("aria-expanded", String(tapped === m.id)); top.append(d); } e.append(top);
    if (game) {
      const j = el("div", "lc-j"), t = el("div"), a = el("a", "lc-btn", "Join"); a.href = game.href; a.dataset.play = game.id; if (game.away) { a.target = "_blank"; a.rel = "noopener"; }
      if (game.img) { const i = el("img"); i.src = game.img; i.alt = ""; j.append(i); } t.append(el("b", "", game.name), el("p", "", `${m.who === you ? "You are" : `${m.name} is`} looking for players`)); j.append(t, a); e.append(j);
    }
    if (m.text) e.append(el("p", "lc-t", m.text));
    if (tapped === m.id) {
      const o = el("div", "lc-menu"); if (m.who === you) o.append(button("", "Delete", () => post({ t: "delete", id: m.id })));
      else o.append(button("", "Report", () => { sent = ""; post({ t: "report", id: m.id }); tapped = 0; told.add(String(m.id)); keep("lg_told", [...told].slice(-200).join(",")); draw(); say.textContent = "Thanks. You won't see that message again."; }), button("", "Hide this person", () => { hidden.add(m.who); keep("lg_hide", [...hidden].slice(-200).join(",")); tapped = 0; draw(); }));
      e.append(o);
    }
    return e;
  }
  const seen = () => list.filter(m => !hidden.has(m.who) && !told.has(String(m.id)) && (!m.game || m.text || games().some(g => g.id === m.game)));
  function draw(down = false) {
    root.hidden = !on; const l = seen(), last = Number(keep("lg_chat")) || 0, fresh = l.filter(m => m.id > last && m.who !== you).length; count.textContent = `${here} online`;
    pill.hidden = open; box.hidden = !open; pill.replaceChildren(el("span", "lc-dot"), `${here} online · Chat`); if (fresh) pill.append(el("span", "lc-n", fresh > 9 ? "9+" : String(fresh))); pill.setAttribute("aria-label", `Open chat, ${here} online${fresh ? `, ${fresh} new` : ""}`);
    if (!open) return; const low = down || !rows.childElementCount || rows.scrollHeight - rows.scrollTop - rows.clientHeight < 40;
    const held = rows.contains(document.activeElement) && document.activeElement !== rows, on1 = (document.activeElement as HTMLElement).dataset.of ?? String(tapped);
    rows.replaceChildren(...(l.length ? l.map(row) : [el("p", "lc-none", "Quiet so far. Say hello, or look for players for a game.")])); if (held) (rows.querySelector<HTMLElement>(`[data-of="${on1}"]`) ?? rows).focus({ preventScroll: true }); if (low) rows.scrollTop = rows.scrollHeight;      // drawing again must not lose the keyboard's place
    if (l.length) keep("lg_chat", String(Math.max(last, l[l.length - 1].id)));
  }
  function show(yes: boolean) { open = yes; say.textContent = ""; draw(true); if (yes) { if (matchMedia("(pointer:fine)").matches) text.focus(); else x.focus({ preventScroll: true }); } else pill.focus({ preventScroll: true }); }
  root.addEventListener("keydown", e => { if (e.key === "Escape" && open) show(false); });
  // Keep the box above a phone's keyboard.
  const lift = () => { const v = window.visualViewport!; root.style.setProperty("--up", `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); root.style.setProperty("--tall", `${v.height}px`); }; window.visualViewport?.addEventListener("resize", lift); window.visualViewport?.addEventListener("scroll", lift);

  function got(d: In) {
    if (d.t === "hello") { you = d.you!; on = d.on!; here = d.online!; list = d.list!; wait = 5000; draw(true); online(here); }
    else if (d.t === "online") { here = d.n!; draw(); online(here); }
    else if (d.t === "msg") { list = [...list.filter(m => m.id !== d.m!.id), d.m!].slice(-80); draw(d.m!.who === you); }
    else if (d.t === "gone") { list = list.filter(m => m.id !== d.id); draw(); }
    else if (d.t === "open") { on = d.on!; list = d.list ?? []; if (!on) open = false; draw(); }
    else if (d.t === "ok" && (d.of === "say" || d.of === "find") && sent) { text.value = ""; finder.hidden = true; sent = ""; }
    else if (d.t === "no") { say.textContent = WHY[d.why!] ?? "That didn't work. Try again."; if (d.why === "name") name.focus(); }
  }
  function connect() {
    if (ws && ws.readyState < 2) return; const quiet = keep("lg_off") === "1" ? "&quiet=1" : "", w = ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/chat?vid=${LG!.vid}${quiet}`);
    w.onmessage = e => { if (e.data !== "pong") try { got(JSON.parse(e.data as string)); } catch { /* not for us */ } };
    w.onclose = () => { if (w !== ws) return; clearInterval(beat); online(null); if (!open) root.hidden = true; if (!document.hidden) setTimeout(connect, wait + Math.random() * 3000); wait = Math.min(wait * 2, 600000); };      // slower each time, so a full room is left in peace
    clearInterval(beat); beat = window.setInterval(() => { if (w.readyState === 1) w.send("ping"); if (open && !document.hidden && !tapped) draw(); }, 60000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && (!ws || ws.readyState > 1)) { wait = 5000; connect(); } });
  addEventListener("pagehide", () => ws?.close()); addEventListener("pageshow", e => { if (e.persisted) connect(); });
  connect();
}
