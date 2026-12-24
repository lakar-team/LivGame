// POST /api/contact { vid, kind, text, contact }: a message to the owner, shown on /stats/.
import { isVid, json, now, read, using, type Ctx } from "../../server/db";
import { line } from "../../server/added";

export const onRequestPost = async ({ request, env }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); const b = await read(request, 6000); if (!b) return json({ error: "bad" }, 400);
  const vid = String(b.vid ?? ""), t = now(), kind = ["remove", "problem", "other"].includes(String(b.kind)) ? String(b.kind) : "other", contact = line(b.contact, 100), text = String(b.text ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, 1500);
  if (!isVid(vid) || text.length < 5) return json({ error: "missing" }, 400);
  return using(db, async () => {
    const n = await db.prepare("SELECT (SELECT COUNT(*) FROM messages WHERE vid = ?1 AND at > ?2) AS mine, (SELECT COUNT(*) FROM messages) AS all_").bind(vid, t - 86400).first<{ mine: number; all_: number }>(); if (n && (n.mine >= 5 || n.all_ >= 1000)) return json({ error: "enough" }, 429);
    await db.prepare("INSERT INTO messages (kind, body, contact, vid, at) VALUES (?, ?, ?, ?, ?)").bind(kind, text, contact, vid, t).run(); return json({ ok: true });
  });
};
