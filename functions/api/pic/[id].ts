// GET /api/pic/12: the picture of an added game. One that isn't live is only shown to the owner.
import { isOwner, json, using, type Ctx } from "../../../server/db";

export const onRequestGet = async ({ request, env, params }: Ctx) => {
  const db = env.DB, id = Number(params?.id); if (!db || !Number.isInteger(id)) return json({ error: "gone" }, 404); const owner = isOwner(request, env);
  const p = await using(db, () => db.prepare("SELECT data FROM pics WHERE id = ?1 AND (?2 = 1 OR EXISTS (SELECT 1 FROM added WHERE id = ?1 AND state = 'live'))").bind(id, owner ? 1 : 0).first<{ data: string }>()); if (!p) return json({ error: "gone" }, 404);
  return new Response(Uint8Array.from(atob(p.data), c => c.charCodeAt(0)), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": owner ? "no-store" : "public, max-age=3600" } });
};
