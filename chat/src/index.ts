// One room for the whole site: who is here now, and the chat. Connections sleep while nobody talks (Cloudflare calls it hibernation), so an open page costs nothing.
// The site's own function /api/chat lets people in and adds the headers x-vid (the browser's random id), x-net (their address, only used scrambled), x-quiet (not counted) and x-read (may read, not write).
// The owner uses plain requests with x-owner instead of a connection.
//   in:  { t: "say", name, text } { t: "find", name, game, text } { t: "report", id } { t: "delete", id }
//   owner: { t: "list" } { t: "say", text } { t: "hide", id } { t: "mute", id } { t: "open", on }, each answered with { on, online, list }
//   out: { t: "hello", you, on, online, list } { t: "online", n } { t: "msg", m } { t: "gone", id } { t: "open", on } { t: "ok", of } { t: "no", why }
import { DurableObject } from "cloudflare:workers";
import { nickname, refuse, tidy } from "./rules";

interface Env { ROOM: DurableObjectNamespace<Room> }
interface Who { vid: string; net: string; id: string; quiet: boolean; read: boolean; at: number }
interface Msg { id: number; who: string; name: string; text: string; game: string; host: number; at: number }

const DAY = 86400, SHOWN = 80, MAX = 200, GAP = 3, PER_MINUTE = 8, ROOM_PER_MINUTE = 60, REPORTS = 3, STRIKES = 3, PER_NET = 200, NET_PER_MINUTE = 25, FULL = 5000, SILENT = 150;
const now = () => Math.floor(Date.now() / 1000);

export class Room extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  private salt = ""; private on = true; private told = -1; private timer = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, vid TEXT NOT NULL, net TEXT NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, game TEXT NOT NULL, host INTEGER NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS reports (id INTEGER NOT NULL, vid TEXT NOT NULL, net TEXT NOT NULL, PRIMARY KEY (id, vid));
      CREATE TABLE IF NOT EXISTS mutes (k TEXT PRIMARY KEY, until INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
    this.sql.exec("INSERT OR IGNORE INTO meta (k, v) VALUES ('salt', ?), ('on', '1')", crypto.randomUUID());
    for (const r of this.sql.exec<{ k: string; v: string }>("SELECT k, v FROM meta")) { if (r.k === "salt") this.salt = r.v; if (r.k === "on") this.on = r.v === "1"; }
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));      // answered without waking up
  }

  async fetch(request: Request) {
    if (request.headers.get("x-owner") === "1" && request.method === "POST") return this.owner(await request.json() as Record<string, unknown>);
    if (request.headers.get("upgrade") !== "websocket") return new Response("Not here", { status: 426 });
    const h = (k: string) => request.headers.get(k) ?? "", vid = h("x-vid"); if (!/^[a-z0-9-]{16,64}$/.test(vid)) return new Response("Bad id", { status: 400 });
    const net = await this.scramble("net:" + h("x-net")), all = this.ctx.getWebSockets(); if (all.length >= FULL || this.ctx.getWebSockets("n:" + net).length >= PER_NET) return new Response("Full", { status: 503 });
    const me: Who = { vid, net, id: (await this.scramble("who:" + vid)).slice(0, 10), quiet: h("x-quiet") === "1", read: h("x-read") === "1", at: now() }, pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], ["n:" + net]); pair[1].serializeAttachment(me);
    pair[1].send(JSON.stringify({ t: "hello", you: me.id, on: this.on, online: this.count(), list: this.on ? this.recent() : [] })); this.tell();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const me = ws.deserializeAttachment() as Who, no = (why: string) => ws.send(JSON.stringify({ t: "no", why })); let b: Record<string, unknown>;
    if (typeof raw !== "string" || raw.length > 1500) return no("bad"); try { b = JSON.parse(raw); } catch { return no("bad"); } if (!b || typeof b !== "object") return no("bad");
    const ok = () => ws.send(JSON.stringify({ t: "ok", of: b.t })), id = Number(b.id);
    if (me.read) return no("read");
    if (b.t === "say" || b.t === "find") { const why = this.post(me, b); return why ? no(why) : ok(); }
    const m = Number.isInteger(id) ? this.sql.exec<{ vid: string; net: string }>("SELECT vid, net FROM msgs WHERE id = ? AND hidden = 0", id).toArray()[0] : undefined; if (!m) return no("gone");
    if (b.t === "delete" && m.vid === me.vid) { this.sql.exec("DELETE FROM msgs WHERE id = ?", id); this.all({ t: "gone", id }); return ok(); }
    if (b.t === "report" && m.vid !== me.vid) {
      this.sql.exec("INSERT OR IGNORE INTO reports (id, vid, net) VALUES (?, ?, ?)", id, me.vid, me.net);
      const r = this.sql.exec<{ n: number; nets: number }>("SELECT COUNT(*) AS n, COUNT(DISTINCT net) AS nets FROM reports WHERE id = ?", id).one();
      if (r.n >= REPORTS && r.nets > 1) { this.hide(id); if (this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM msgs WHERE vid = ? AND hidden = 1", m.vid).one().n >= STRIKES) this.mute(m.vid, m.net); }
      return ok();
    }
    no("bad");
  }
  private owner(b: Record<string, unknown>) {
    const id = Number(b.id), m = Number.isInteger(id) ? this.sql.exec<{ vid: string; net: string }>("SELECT vid, net FROM msgs WHERE id = ?", id).toArray()[0] : undefined, text = tidy(b.text, MAX); this.forget();
    if (b.t === "open") { this.on = b.on === true; this.sql.exec("UPDATE meta SET v = ? WHERE k = 'on'", this.on ? "1" : "0"); this.all({ t: "open", on: this.on, list: this.on ? this.recent() : [] }); }
    if (b.t === "hide" && m) this.hide(id);
    if (b.t === "mute" && m) this.mute(m.vid, m.net);
    if (b.t === "say" && text) this.add("owner", "owner", "owner", "Livgame", text, "", 1);
    const list = this.sql.exec("SELECT id, name, text, game, host, at, hidden, (SELECT COUNT(*) FROM reports r WHERE r.id = m.id) AS reports, EXISTS (SELECT 1 FROM mutes WHERE k = m.vid) AS muted FROM msgs m ORDER BY id DESC LIMIT 200").toArray();
    return Response.json({ on: this.on, online: this.count(), list });
  }
  webSocketClose(ws: WebSocket) { this.tell(ws); }
  webSocketError(ws: WebSocket) { this.tell(ws); }

  /** Once an hour while there is something to forget. */
  async alarm() { this.forget(); if (this.sql.exec<{ n: number }>("SELECT (SELECT COUNT(*) FROM msgs) + (SELECT COUNT(*) FROM mutes) AS n").one().n) await this.ctx.storage.setAlarm(Date.now() + 3600e3); }
  private forget() { const t = now(); this.sql.exec("DELETE FROM reports WHERE id IN (SELECT id FROM msgs WHERE at < ?)", t - DAY); this.sql.exec("DELETE FROM msgs WHERE at < ?", t - DAY); this.sql.exec("DELETE FROM mutes WHERE until < ?", t); }

  private post(me: Who, b: Record<string, unknown>): string | null {
    if (!this.on) return "closed"; const t = now(), text = tidy(b.text, MAX), game = b.t === "find" ? String(b.game ?? "") : ""; this.forget();
    if (this.sql.exec("SELECT 1 FROM mutes WHERE k IN (?, ?)", me.vid, me.net).toArray().length) return "muted";
    if (b.t === "find" ? !/^[a-z0-9-]{1,60}$/.test(game) : !text) return "bad";
    const why = refuse(text); if (why) return why;
    const name = nickname(b.name); if (b.name && !name) return "name";
    const mine = this.sql.exec<{ text: string; game: string; at: number }>("SELECT text, game, at FROM msgs WHERE vid = ? AND at > ? ORDER BY id DESC", me.vid, t - 600).toArray(), last = this.sql.exec<{ at: number | null }>("SELECT MAX(at) AS at FROM msgs WHERE vid = ?", me.vid).one().at ?? 0, same = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (t - last < GAP || mine.filter(m => m.at > t - 60).length >= PER_MINUTE) return "slow";
    if (mine.some(m => m.game === game && (game || (same(m.text) === same(text) && text.length > 4)))) return "again";
    const lately = this.sql.exec<{ n: number; net: number }>("SELECT COUNT(*) AS n, COALESCE(SUM(net = ?), 0) AS net FROM msgs WHERE at > ?", me.net, t - 60).one(); if (lately.n >= ROOM_PER_MINUTE || lately.net >= NET_PER_MINUTE) return "slow";
    this.add(me.vid, me.net, me.id, name || "Guest " + me.id.slice(0, 4), text, game, 0); return null;
  }
  private add(vid: string, net: string, who: string, name: string, text: string, game: string, host: number) {
    const m = this.sql.exec<{ id: number }>("INSERT INTO msgs (vid, net, who, name, text, game, host, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id", vid, net, who, name, text, game, host, now()).one();
    this.all({ t: "msg", m: this.recent(m.id)[0] }); this.ctx.waitUntil(this.ctx.storage.getAlarm().then(a => a === null ? this.ctx.storage.setAlarm(Date.now() + 3600e3) : undefined));
  }
  private recent(only = 0): Msg[] { return this.sql.exec("SELECT id, who, name, text, game, host, at FROM msgs WHERE hidden = 0 AND at > ? AND (?2 = 0 OR id = ?2) ORDER BY id DESC LIMIT ?3", now() - DAY, only, SHOWN).toArray().reverse() as unknown as Msg[]; }
  private hide(id: number) { this.sql.exec("UPDATE msgs SET hidden = 1 WHERE id = ?", id); this.all({ t: "gone", id }); }
  /** A day without posting for the browser, an hour for its address (phones on one mobile network can share it), and everything they said is hidden. */
  private mute(vid: string, net: string) {
    for (const [k, long] of [[vid, DAY], [net, 3600]] as const) this.sql.exec("INSERT INTO mutes (k, until) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET until = ?2", k, now() + long);
    for (const r of this.sql.exec<{ id: number }>("SELECT id FROM msgs WHERE vid = ? AND hidden = 0", vid).toArray()) this.hide(r.id);
  }
  /** Addresses and ids are never kept or shown as they are. */
  private async scramble(s: string) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(this.salt + s)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join(""); }
  /** Different browsers that are connected. A phone that fell asleep stops sending its "ping" and drops out. */
  private count(without?: WebSocket) { const s = new Set<string>(), t = now() - SILENT; for (const w of this.ctx.getWebSockets()) { if (w === without || w.readyState !== WebSocket.OPEN) continue; const a = w.deserializeAttachment() as Who | null; if (a && !a.quiet && Math.max(a.at, (this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() ?? 0) / 1000) > t) s.add(a.vid); } return s.size; }
  /** Tells everyone how many are here, at most once in two seconds. */
  private tell(without?: WebSocket) {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = 0; const n = this.count(without); if (n !== this.told) { this.told = n; this.all({ t: "online", n }); } }, 2000) as unknown as number;
  }
  private all(o: object) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets()) try { w.send(s); } catch { /* it is leaving */ } }
}

export default { fetch: () => new Response("Not here", { status: 404 }) };
