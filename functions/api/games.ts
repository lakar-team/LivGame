// GET /api/games: the owner's changes to our own games (marked "edit"), then the added games that are live, for the main page. Shared by everyone for a minute.
import { json, using, type Ctx } from "../../server/db";
import { EDIT, our, pictureOf, type Edit } from "../../server/ours";
import { picture, slugFor, type Added } from "../../server/added";

export const onRequestGet = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json([]);
  const cache = (caches as unknown as { default: Cache }).default, key = new URL("/api/games", request.url).href, hit = await cache.match(key); if (hit) return hit;
  // One-off, to be removed once it has run: these games were let in without a category, so no category page showed them.
  await using(db, () => db.prepare("UPDATE added SET cats = CASE id WHEN 1 THEN 'action,racing' WHEN 2 THEN 'build,friends' WHEN 3 THEN 'sport,friends,my' WHEN 6 THEN 'build,quick,my' WHEN 7 THEN 'racing,my' WHEN 8 THEN 'sport,friends,my' WHEN 9 THEN 'build,my' WHEN 10 THEN 'quick,friends' WHEN 11 THEN 'build,quick' WHEN 12 THEN 'quick' WHEN 15 THEN 'build,my' WHEN 16 THEN 'build,my' WHEN 17 THEN 'action,my' WHEN 18 THEN 'action,my' WHEN 19 THEN 'build,my' WHEN 20 THEN 'explore,my' WHEN 21 THEN 'build,my' WHEN 22 THEN 'build' END WHERE cats = '' AND id IN (1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20, 21, 22)").run());
  const r = await using(db, () => db.prepare("SELECT id, url, name, about, story, maker, link, cats, at, (SELECT p.at FROM pics p WHERE p.id = a.id) AS pic FROM added a WHERE state = 'live' ORDER BY id").all<Added & { pic: number | null }>());
  const edits = await using(db, () => db.prepare(EDIT).all<Edit>()), changed = edits.results.flatMap(e => { const g = our(e.game); return g ? [{ edit: true, id: g.id, slug: g.slug, url: new URL(g.url, request.url).href, name: e.name ?? g.name, about: e.about ?? g.about, story: e.story ?? "", maker: e.maker ?? g.maker, link: e.link ?? g.link, by: e.maker !== null || e.link !== null, cats: (e.cats ?? g.cats).split(",").filter(Boolean), pic: pictureOf(e), off: !!e.off }] : []; });
  const out = json([...changed, ...r.results.map(g => ({ id: `u-${g.id}`, slug: slugFor(g), url: g.url, name: g.name, about: g.about, story: g.story, maker: g.maker, link: g.link, cats: g.cats ? g.cats.split(",") : [], at: g.at, pic: g.pic === null ? "" : picture(g.id, g.pic) }))], 200, "public, max-age=60");
  waitUntil(cache.put(key, out.clone())); return out;
};
