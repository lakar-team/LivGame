// GET /api/pic/12: the picture of an added game, or with a name such as x-hot-keys the one the owner chose for one of our own. One that isn't live is only shown to the owner.
import { isOwner, json, shared, using, type Ctx } from "../../../server/db";
import { our } from "../../../server/ours";

export const onRequestGet = async (c: Ctx) => {
  const { request, env, params } = c;
  const db = env.DB, name = String(params?.id), id = Number(name); if (!db || !(Number.isInteger(id) || our(name))) return json({ error: "gone" }, 404); const owner = isOwner(request, env);
  const v = Number(new URL(request.url).searchParams.get("v")) || 0;      // a new picture has a new number, so browsers may keep this one for a month
  const find = async () => {
  const p = await using(db, () => our(name) ? db.prepare("SELECT pic AS data FROM edits WHERE game = ?1 AND pic IS NOT NULL AND (off = 0 OR ?2 = 1)").bind(name, owner ? 1 : 0).first<{ data: string }>() : db.prepare("SELECT data FROM pics WHERE id = ?1 AND (?2 = 1 OR EXISTS (SELECT 1 FROM added WHERE id = ?1 AND state = 'live'))").bind(id, owner ? 1 : 0).first<{ data: string }>()); if (!p) return json({ error: "gone" }, 404);
  return new Response(Uint8Array.from(atob(p.data), c => c.charCodeAt(0)), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": owner ? "no-store" : v ? "public, max-age=2592000, s-maxage=3600" : "public, max-age=3600" } });
  };
  return owner ? find() : shared(c, `/api/pic/${name}?v=${v}`, find);
};
