// The owner's inbox on /stats/: games people added and messages. Needs the header "x-stats-key".
// GET  /api/inbox: { games, ours, messages, cats, faults }; "ours" are the games in the code, with the owner's changes
// GET  /api/inbox?big: { big }, stored pictures from before they were kept small
// POST /api/inbox { smaller: "12" or "x-hot-keys", at, pic } swaps such a picture for the same one made smaller
// POST /api/inbox { fixed: "x-hot-keys" or "u-12" } clears the reports of a game
// POST /api/inbox { game: ID, state: "live" | "off", url, name, about, story, maker, link, cats, pic } or { game: ID, remove: true } or { message: ID } (deletes it)
import { fresh, isGame, isOwner, json, now, read, using, type Ctx } from "../../server/db";
import { retrouble } from "./fault";
import cats from "../../src/lobby/cats.json";
import { EDIT, our, ours, pictureOf, taken, type Edit } from "../../server/ours";
import { CATS, PIC, SMALL, STORY, jpeg, line, lines, picture, same, slugFor, webAddress, type Added } from "../../server/added";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  if (new URL(request.url).searchParams.has("big")) return using(db, async () => {
    const r = await db.prepare("SELECT CAST(id AS TEXT) AS id, at FROM pics WHERE LENGTH(data) > ?1 UNION ALL SELECT game, COALESCE(pic_at, 0) FROM edits WHERE LENGTH(pic) > ?1").bind(SMALL).all<{ id: string; at: number }>();
    return json({ big: r.results.map(p => ({ ...p, img: picture(p.id, p.at) })) });
  });
  return using(db, async () => {
    const [games, messages, edits, faults] = await Promise.all([
      db.prepare("SELECT id, url, name, about, story, maker, link, cats, contact, role, at, state, (SELECT p.at FROM pics p WHERE p.id = a.id) AS pic FROM added a ORDER BY state = 'new' DESC, id DESC LIMIT 200").all<Added & { pic: number | null }>(),
      db.prepare("SELECT id, kind, body, contact, at FROM messages ORDER BY id DESC LIMIT 100").all(),
      db.prepare(EDIT).all<Edit>(),
      db.prepare("SELECT game, kind, COUNT(*) AS n, MAX(at) AS at FROM faults GROUP BY game, kind").all(),
    ]);
    return json({ games: games.results.map(g => ({ ...g, slug: slugFor(g), img: g.pic === null ? "" : picture(g.id, g.pic) })), ours: ours.map(g => { const e = edits.results.find(x => x.game === g.id); return { ...g, url: e?.url ?? g.url, name: e?.name ?? g.name, about: e?.about ?? g.about, story: e?.story ?? "", maker: e?.maker ?? g.maker, link: e?.link ?? g.link, cats: e?.cats ?? g.cats, state: e?.off ? "off" : "live", edited: !!e, img: e && pictureOf(e), share: `/og/${g.slug}.jpg` }; }), messages: messages.results, faults: faults.results, cats: cats.filter(c => CATS.includes(c.id)).map(c => ({ id: c.id, name: c.name })) });
  });
};
export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  const b = await read(request, PIC + 8000); if (!b) return json({ error: "bad" }, 400);
  if (typeof b.smaller === "string") return using(db, async () => {
    const pic = jpeg(b.pic), id = String(b.smaller), at = Number(b.at); if (!pic || pic.length > SMALL || !Number.isInteger(at)) return json({ error: "picture" }, 400);
    // only while it is still the picture that was made smaller, and only if this one really is smaller
    await db.prepare(our(id) ? "UPDATE edits SET pic = ?2, pic_at = ?3 WHERE game = ?1 AND COALESCE(pic_at, 0) = ?4 AND LENGTH(pic) > LENGTH(?2)" : "UPDATE pics SET data = ?2, at = ?3 WHERE id = CAST(?1 AS INTEGER) AND at = ?4 AND LENGTH(data) > LENGTH(?2)").bind(id, pic, now(), at).run();
    waitUntil(fresh(request, "/api/games", db)); return json({ ok: true });
  });
  if (isGame(String(b.fixed))) return using(db, async () => { await db.batch([db.prepare("DELETE FROM faults WHERE game = ?").bind(String(b.fixed)), retrouble(db, String(b.fixed))]); waitUntil(fresh(request, "/api/scores", db)); return json({ ok: true }); });
  const id = Number(b.game ?? b.message), own = typeof b.game === "string" ? our(b.game) : undefined; if (!own && !Number.isInteger(id)) return json({ error: "bad" }, 400);
  return using(db, async () => {
    if (b.message !== undefined) await db.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
    else if (own && b.remove === true) await db.prepare("DELETE FROM edits WHERE game = ?").bind(own.id).run();      // back to how it is in the code
    else if (b.remove === true) await db.batch([db.prepare("DELETE FROM added WHERE id = ?").bind(id), db.prepare("DELETE FROM pics WHERE id = ?").bind(id)]);
    else {
      const name = line(b.name, 60), about = line(b.about, 160), story = lines(b.story, STORY); if (!["live", "off"].includes(String(b.state)) || name.length < 2 || about.length < 2) return json({ error: "bad" }, 400);
      // who made it: the person who sent the game in may have named the wrong one
      const maker = b.maker === undefined ? null : line(b.maker, 40), link = b.link === undefined ? null : b.link ? webAddress(b.link)?.href : ""; if (maker !== null && maker.length < 2 && !own?.here) return json({ error: "maker" }, 400); if (link === undefined) return json({ error: "link" }, 400);
      // the game moved: the listing, with its players, ratings and comments, stays the same one
      const url = b.url === undefined || own?.here ? null : webAddress(b.url)?.href; if (url === undefined) return json({ error: "address" }, 400);
      if (url !== null) { const was = (own ? await db.prepare("SELECT url FROM edits WHERE game = ?").bind(own.id).first<{ url: string | null }>() : await db.prepare("SELECT url FROM added WHERE id = ?").bind(id).first<{ url: string }>())?.url ?? own?.url ?? ""; if (same(url) !== same(was) && await taken(db, url, own ? own.id : `u-${id}`)) return json({ error: "already" }, 409); }
      const pic = b.pic ? jpeg(b.pic) : null; if (b.pic && !pic) return json({ error: "picture" }, 400);
      const kinds = Array.isArray(b.cats) ? CATS.filter(c => (b.cats as unknown[]).includes(c)).join(",") : null;
      if (own) {      // only what differs from the code is kept
        const diff = (v: string | null, was: string) => v === null || v === was ? null : v, away = !own.here;
        await db.prepare("INSERT INTO edits (game, name, about, story, maker, link, cats, off, pic, pic_at, url) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11) ON CONFLICT (game) DO UPDATE SET name = ?2, about = ?3, story = ?4, maker = ?5, link = ?6, cats = ?7, off = ?8, pic = COALESCE(?9, pic), pic_at = COALESCE(?10, pic_at), url = CASE WHEN ?12 = 1 THEN ?11 ELSE url END")
          .bind(own.id, diff(name, own.name), diff(about, own.about), diff(story, ""), away ? diff(maker, own.maker) : null, away ? diff(link, own.link) : null, kinds === null ? null : diff(CATS.concat("here").filter(c => kinds.split(",").includes(c) || (c === "here" && own.here)).join(","), CATS.concat("here").filter(c => own.cats.split(",").includes(c)).join(",")), b.state === "off" ? 1 : 0, pic, pic ? now() : null, url === null ? null : diff(url, new URL(own.url, request.url).href), url === null ? 0 : 1).run();
        waitUntil(fresh(request, "/api/games", db)); return json({ ok: true });
      }
      const jobs = [db.prepare("UPDATE added SET state = ?, name = ?, about = ?, story = ?, maker = COALESCE(?, maker), link = COALESCE(?, link), cats = COALESCE(?, cats), url = COALESCE(?, url), key = COALESCE(?, key) WHERE id = ?").bind(String(b.state), name, about, story, maker, link, kinds, url, url === null ? null : same(url), id)];
      if (pic) jobs.push(db.prepare("INSERT INTO pics (id, data, at) SELECT id, ?2, ?3 FROM added WHERE id = ?1 ON CONFLICT (id) DO UPDATE SET data = excluded.data, at = excluded.at").bind(id, pic, now()));
      await db.batch(jobs);
    }
    waitUntil(fresh(request, "/api/games", db)); return json({ ok: true });
  });
};
