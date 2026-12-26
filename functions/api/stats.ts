// GET /api/stats: what the main page shows. { live, visitors, games }, or { live: null } while no database is connected.
import { LIVE, heatNow, json, now, shared, using, type Ctx, type DB } from "../../server/db";

export const onRequestGet = async (c: Ctx) => {
  const db = c.env.DB; if (!db) return json({ live: null });
  // One answer is shared by everyone for a minute, so a busy day doesn't use up the database's free reads.
  try { return await shared(c, "/api/stats", async () => json(await using(db, () => stats(db)), 200, "public, max-age=60")); }
  catch { return json({ live: null }); }
};

async function stats(db: DB) {
  const since = now() - LIVE, [here, games, countries] = await Promise.all([
    db.prepare("SELECT vid, game FROM sessions WHERE last_seen > ?").bind(since).all<{ vid: string; game: string }>(),
    db.prepare("SELECT game, players, stars, votes, comments, heat FROM games WHERE game <> 'lobby'").all<{ game: string; players: number; stars: number; votes: number; comments: number; heat: number }>(),
    db.prepare("SELECT country, n FROM countries ORDER BY n DESC").all<{ country: string; n: number }>(),
  ]);
  const live: Record<string, number> = {}; for (const r of here.results) live[r.game] = (live[r.game] ?? 0) + 1;
  return {
    live: { total: new Set(here.results.map(r => r.vid)).size, games: live },
    visitors: { total: countries.results.reduce((a, c) => a + c.n, 0), countries: countries.results.slice(0, 30) },
    games: Object.fromEntries(games.results.map(({ game, ...g }) => [game, { ...g, heat: Math.round(g.heat / heatNow() * 100) / 100 }])),
  };
}
