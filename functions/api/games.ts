// GET /api/games: the owner's changes to our own games (marked "edit"), then the added games that are live, for the main page. Shared by everyone for a minute.
import { json, using, type Ctx } from "../../server/db";
import { EDIT, our, pictureOf, type Edit } from "../../server/ours";
import { picture, slugFor, type Added } from "../../server/added";

export const onRequestGet = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json([]);
  const cache = (caches as unknown as { default: Cache }).default, key = new URL("/api/games", request.url).href, hit = await cache.match(key); if (hit) return hit;
  // One-off, to be removed once it has run: Seram moves to the new Horror category.
  await using(db, () => db.prepare("UPDATE added SET cats = 'horror,explore,my' WHERE id = 20 AND cats = 'explore,my'").run());
  const r = await using(db, () => db.prepare("SELECT id, url, name, about, story, maker, link, cats, at, (SELECT p.at FROM pics p WHERE p.id = a.id) AS pic FROM added a WHERE state = 'live' ORDER BY id").all<Added & { pic: number | null }>());
  const edits = await using(db, () => db.prepare(EDIT).all<Edit>()), changed = edits.results.flatMap(e => { const g = our(e.game); return g ? [{ edit: true, id: g.id, slug: g.slug, url: new URL(g.url, request.url).href, name: e.name ?? g.name, about: e.about ?? g.about, story: e.story ?? "", maker: e.maker ?? g.maker, link: e.link ?? g.link, by: e.maker !== null || e.link !== null, cats: (e.cats ?? g.cats).split(",").filter(Boolean), pic: pictureOf(e), off: !!e.off }] : []; });
  const out = json([...changed, ...r.results.map(g => ({ id: `u-${g.id}`, slug: slugFor(g), url: g.url, name: g.name, about: g.about, story: g.story, maker: g.maker, link: g.link, cats: g.cats ? g.cats.split(",") : [], at: g.at, pic: g.pic === null ? "" : picture(g.id, g.pic) }))], 200, "public, max-age=60");
  waitUntil(cache.put(key, out.clone())); return out;
};
