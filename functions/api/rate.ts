// POST /api/rate { vid, game, stars }: one rating (1 to 5) per browser and game, which can be changed; 0 takes it back.
// Only someone who opened the game from this site can rate it.
import { fresh, isGame, isVid, json, now, read, using, type Ctx } from "../../server/db";

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503);
  const b = await read(request); if (!b) return json({ error: "bad" }, 400);
  const vid = String(b.vid ?? ""), game = String(b.game ?? ""), stars = Number(b.stars);
  if (!isVid(vid) || !isGame(game) || !Number.isInteger(stars) || stars < 0 || stars > 5) return json({ error: "bad" }, 400);
  return using(db, async () => {
    if (!await db.prepare("SELECT 1 AS ok FROM players WHERE game = ? AND vid = ?").bind(game, vid).first()) return json({ error: "play-first" }, 409);
    await db.batch([
      stars ? db.prepare("INSERT INTO ratings (game, vid, stars, at) VALUES (?, ?, ?, ?) ON CONFLICT (game, vid) DO UPDATE SET stars = excluded.stars, at = excluded.at").bind(game, vid, stars, now())
        : db.prepare("DELETE FROM ratings WHERE game = ? AND vid = ?").bind(game, vid),
      db.prepare("UPDATE games SET stars = (SELECT COALESCE(SUM(stars), 0) FROM ratings WHERE game = ?1), votes = (SELECT COUNT(*) FROM ratings WHERE game = ?1) WHERE game = ?1").bind(game),
    ]);
    waitUntil(fresh(request, "/api/scores", db)); return json(await db.prepare("SELECT stars, votes FROM games WHERE game = ?").bind(game).first());
  });
};
