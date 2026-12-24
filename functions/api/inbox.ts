// The owner's inbox on /stats/: games people added and messages. Needs the header "x-stats-key".
// GET  /api/inbox: { games, messages }
// POST /api/inbox { game: ID, state: "live" | "off", name, about, story, maker, link, cats, pic } or { game: ID, remove: true } or { message: ID } (deletes it)
import { isOwner, json, now, read, using, type Ctx } from "../../server/db";
import cats from "../../src/lobby/cats.json";
import { CATS, PIC, STORY, jpeg, line, lines, slugFor, webAddress, type Added } from "../../server/added";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  return using(db, async () => {
    const [games, messages] = await Promise.all([
      db.prepare("SELECT id, url, name, about, story, maker, link, cats, contact, role, at, state, EXISTS (SELECT 1 FROM pics p WHERE p.id = a.id) AS pic FROM added a ORDER BY state = 'new' DESC, id DESC LIMIT 200").all<Added>(),
      db.prepare("SELECT id, kind, body, contact, at FROM messages ORDER BY id DESC LIMIT 100").all(),
    ]);
    return json({ games: games.results.map(g => ({ ...g, slug: slugFor(g) })), messages: messages.results, cats: cats.filter(c => CATS.includes(c.id)).map(c => ({ id: c.id, name: c.name })) });
  });
};
export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  const b = await read(request, PIC + 8000); if (!b) return json({ error: "bad" }, 400); const id = Number(b.game ?? b.message); if (!Number.isInteger(id)) return json({ error: "bad" }, 400);
  return using(db, async () => {
    if (b.message !== undefined) await db.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
    else if (b.remove === true) await db.batch([db.prepare("DELETE FROM added WHERE id = ?").bind(id), db.prepare("DELETE FROM pics WHERE id = ?").bind(id)]);
    else {
      const name = line(b.name, 60), about = line(b.about, 160), story = lines(b.story, STORY); if (!["live", "off"].includes(String(b.state)) || name.length < 2 || about.length < 2) return json({ error: "bad" }, 400);
      // who made it: the person who sent the game in may have named the wrong one
      const maker = b.maker === undefined ? null : line(b.maker, 40), link = b.link === undefined ? null : b.link ? webAddress(b.link)?.href : ""; if (maker !== null && maker.length < 2) return json({ error: "maker" }, 400); if (link === undefined) return json({ error: "link" }, 400);
      const pic = b.pic ? jpeg(b.pic) : null; if (b.pic && !pic) return json({ error: "picture" }, 400);
      const kinds = Array.isArray(b.cats) ? CATS.filter(c => (b.cats as unknown[]).includes(c)).join(",") : null, jobs = [db.prepare("UPDATE added SET state = ?, name = ?, about = ?, story = ?, maker = COALESCE(?, maker), link = COALESCE(?, link), cats = COALESCE(?, cats) WHERE id = ?").bind(String(b.state), name, about, story, maker, link, kinds, id)];
      if (pic) jobs.push(db.prepare("INSERT INTO pics (id, data, at) SELECT id, ?2, ?3 FROM added WHERE id = ?1 ON CONFLICT (id) DO UPDATE SET data = excluded.data, at = excluded.at").bind(id, pic, now()));
      await db.batch(jobs);
    }
    waitUntil((caches as unknown as { default: Cache }).default.delete(new URL("/api/games", request.url).href)); return json({ ok: true });
  });
};
