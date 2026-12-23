// POST /api/moderate { id, hidden } with the header "x-stats-key": hide or show a comment. Used by /stats/. Showing one again clears its reports.
import { isOwner, json, read, using, type Ctx } from "../../server/db";
import { recount } from "./comments";

export const onRequestPost = async ({ request, env }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  const b = await read(request), id = Number(b?.id); if (!b || !Number.isInteger(id)) return json({ error: "bad" }, 400);
  return using(db, async () => {
    const c = await db.prepare("SELECT game FROM comments WHERE id = ?").bind(id).first<{ game: string }>(); if (!c) return json({ error: "gone" }, 404);
    await db.batch([db.prepare("UPDATE comments SET hidden = ? WHERE id = ?").bind(b.hidden ? 1 : 0, id), ...(b.hidden ? [] : [db.prepare("DELETE FROM reports WHERE id = ?").bind(id)]), recount(db, c.game)]);
    return json({ ok: true });
  });
};
