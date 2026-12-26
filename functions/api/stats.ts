// GET /api/stats: what the main page shows. { live, visitors, games }, or { live: null } while no database is connected.
// Who is here now is read once a minute, everything else once in five minutes, and shared by everyone, so a busy day doesn't use up the database's free reads.
import { LIVE, SLOW, heatNow, json, now, shared, using, type Ctx, type DB } from "../../server/db";

export const onRequestGet = async (c: Ctx) => {
  const db = c.env.DB; if (!db) return json({ live: null });
  try {
    const [live, scores] = await Promise.all([
      shared(c, "/api/here", async () => json(await using(db, () => here(db)), 200, "public, max-age=60")).then(r => r.json()),
      shared(c, "/api/scores", async () => json(await using(db, () => totals(db)), 200, SLOW)).then(r => r.json()),
    ]);
    return json({ live, ...(scores as object) });
  } catch { return json({ live: null }); }
};

async function here(db: DB) {
  const { results } = await db.prepare("SELECT vid, game FROM sessions WHERE last_seen > ?").bind(now() - LIVE).all<{ vid: string; game: string }>(), games: Record<string, number> = {};
  for (const r of results) games[r.game] = (games[r.game] ?? 0) + 1;
  return { total: new Set(results.map(r => r.vid)).size, games };
}
async function totals(db: DB) {
  const [games, countries] = await Promise.all([
    db.prepare("SELECT game, players, stars, votes, comments, heat, trouble FROM games WHERE game <> 'lobby'").all<{ game: string; players: number; stars: number; votes: number; comments: number; heat: number; trouble: string }>(),
    db.prepare("SELECT country, n FROM countries ORDER BY n DESC").all<{ country: string; n: number }>(),
  ]);
  return {
    visitors: { total: countries.results.reduce((a, c) => a + c.n, 0), countries: countries.results.slice(0, 30) },
    games: Object.fromEntries(games.results.map(({ game, trouble, ...g }) => [game, { ...g, heat: Math.round(g.heat / heatNow() * 100) / 100, ...(trouble ? { trouble } : {}) }])),
  };
}
