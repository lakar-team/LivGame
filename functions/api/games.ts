// GET /api/games: the owner's changes to our own games (marked "edit"), then the added games that are live, for the main page. Shared by everyone for five minutes.
import { SLOW, json, kept, shared, text, using, type Ctx, type DB } from "../../server/db";
import { EDIT, our, pictureOf, type Edit } from "../../server/ours";
import { picture, slugFor, type Added } from "../../server/added";

export const onRequestGet = async (c: Ctx) => { const db = c.env.DB; return db ? shared(c, "/api/games", async () => text(await using(db, () => kept(db, "/api/games", 3600, () => list(c, db))), 200, SLOW)) : json([]); };

async function list({ request }: Ctx, db: DB) {
  const r = await using(db, () => db.prepare("SELECT id, url, name, about, story, maker, link, cats, at, (SELECT p.at FROM pics p WHERE p.id = a.id) AS pic FROM added a WHERE state = 'live' ORDER BY id").all<Added & { pic: number | null }>());
  const edits = await using(db, () => db.prepare(EDIT).all<Edit>()), changed = edits.results.flatMap(e => { const g = our(e.game); return g ? [{ edit: true, id: g.id, slug: g.slug, url: new URL(e.url ?? g.url, request.url).href, name: e.name ?? g.name, about: e.about ?? g.about, story: e.story ?? "", maker: e.maker ?? g.maker, link: e.link ?? g.link, by: e.maker !== null || e.link !== null, cats: (e.cats ?? g.cats).split(",").filter(Boolean), pic: pictureOf(e), off: !!e.off }] : []; });
  return [...changed, ...r.results.map(g => ({ id: `u-${g.id}`, slug: slugFor(g), url: g.url, name: g.name, about: g.about, story: g.story, maker: g.maker, link: g.link, cats: g.cats ? g.cats.split(",") : [], at: g.at, pic: g.pic === null ? "" : picture(g.id, g.pic) }))];
}
