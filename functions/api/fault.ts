// POST /api/fault { vid, game, kind }: someone says a game has a problem. One report per browser and game, which can be changed; kind "" takes it back.
// Only someone who opened the game from this site can report it. The owner sees every report on /stats/; the card gets a note once ENOUGH people say the same.
import { fresh, isGame, isVid, json, now, read, using, type Ctx, type DB } from "../../server/db";

export const FAULTS = ["opens", "works", "asks", "unfit"];      // doesn't open, doesn't work, asks for money or a login, not suitable
const ENOUGH = 3, PER_DAY = 15, RECENT = 30 * 86400;
/** Works out the note for one game again. "Not suitable" is for the owner to judge, so it is never shown to visitors. */
export const retrouble = (db: DB, game: string) => db.prepare("UPDATE games SET trouble = COALESCE((SELECT kind FROM faults WHERE game = ?1 AND kind <> 'unfit' AND at > ?2 GROUP BY kind HAVING COUNT(*) >= ?3 ORDER BY COUNT(*) DESC LIMIT 1), '') WHERE game = ?1").bind(game, now() - RECENT, ENOUGH);

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); const b = await read(request); if (!b) return json({ error: "bad" }, 400);
  const vid = String(b.vid ?? ""), game = String(b.game ?? ""), kind = String(b.kind ?? ""), t = now(); if (!isVid(vid) || !isGame(game) || (kind && !FAULTS.includes(kind))) return json({ error: "bad" }, 400);
  return using(db, async () => {
    if (!await db.prepare("SELECT 1 AS ok FROM players WHERE game = ? AND vid = ?").bind(game, vid).first()) return json({ error: "play-first" }, 409);
    const n = kind ? await db.prepare("SELECT COUNT(*) AS n FROM faults WHERE vid = ? AND at > ? AND game <> ?").bind(vid, t - 86400, game).first<{ n: number }>() : null; if (n && n.n >= PER_DAY) return json({ error: "enough" }, 429);
    await db.batch([
      kind ? db.prepare("INSERT INTO faults (vid, game, kind, at) VALUES (?, ?, ?, ?) ON CONFLICT (vid, game) DO UPDATE SET kind = excluded.kind, at = excluded.at").bind(vid, game, kind, t) : db.prepare("DELETE FROM faults WHERE vid = ? AND game = ?").bind(vid, game),
      retrouble(db, game),
    ]);
    waitUntil(fresh(request, "/api/scores", db)); return json({ ok: true });
  });
};
