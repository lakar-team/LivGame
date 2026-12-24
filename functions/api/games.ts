// GET /api/games: the added games that are live, for the main page. Shared by everyone for a minute.
import { json, using, type Ctx } from "../../server/db";
import { picture, slugFor, type Added } from "../../server/added";

export const onRequestGet = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json([]);
  const cache = (caches as unknown as { default: Cache }).default, key = new URL("/api/games", request.url).href, hit = await cache.match(key); if (hit) return hit;
  const r = await using(db, () => db.prepare("SELECT id, url, name, about, story, maker, link, cats, at, (SELECT p.at FROM pics p WHERE p.id = a.id) AS pic FROM added a WHERE state = 'live' ORDER BY id").all<Added & { pic: number | null }>());
  const out = json(r.results.map(g => ({ id: `u-${g.id}`, slug: slugFor(g), url: g.url, name: g.name, about: g.about, story: g.story, maker: g.maker, link: g.link, cats: g.cats ? g.cats.split(",") : [], at: g.at, pic: g.pic === null ? "" : picture(g.id, g.pic) })), 200, "public, max-age=60");
  waitUntil(cache.put(key, out.clone())); return out;
};
