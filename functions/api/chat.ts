// GET  /api/chat?vid=ID (a WebSocket): joins the live room, which counts who is here and passes the chat on. The room itself is the project in chat/.
// POST /api/chat { t: "list" | "say" | "hide" | "mute" | "open", ... } with the header "x-stats-key": the owner's side, used by /stats/.
import { isMachine, isOwner, isVid, json, read, type Ctx } from "../../server/db";

const room = (c: Ctx, headers: Record<string, string>, init: RequestInit = {}) => { const r = c.env.CHAT!; return r.get(r.idFromName("main")).fetch(new Request("https://room/", { ...init, headers })); };
/** People behind one home connection share the first half of an IPv6 address. */
function netOf(ip: string) { if (!ip.includes(":")) return ip; const [a, b = ""] = ip.split("::"), l = a.split(":").filter(Boolean), r = b.split(":").filter(Boolean); return [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r].slice(0, 4).join(":"); }

export const onRequestGet = async (c: Ctx) => {
  const { request, env } = c, url = new URL(request.url), vid = url.searchParams.get("vid") ?? "", from = request.headers.get("origin"); if (!env.CHAT) return json({ error: "off" }, 503);
  if (request.headers.get("upgrade") !== "websocket" || !isVid(vid) || !from || from !== url.origin) return json({ error: "bad" }, 400);
  const machine = isMachine(request);      // visitors from data centres may look, but are not counted and can't write
  return room(c, { upgrade: "websocket", "x-vid": vid, "x-net": netOf(request.headers.get("cf-connecting-ip") ?? ""), "x-quiet": machine || url.searchParams.has("quiet") ? "1" : "", "x-read": machine ? "1" : "" });
};
export const onRequestPost = async (c: Ctx) => {
  if (!c.env.CHAT) return json({ error: "off" }, 503); if (!isOwner(c.request, c.env)) return json({ error: "wrong-key" }, 401);
  const b = await read(c.request); if (!b) return json({ error: "bad" }, 400); const r = await room(c, { "x-owner": "1", "content-type": "application/json" }, { method: "POST", body: JSON.stringify(b) }); return json(await r.json(), r.status);
};
