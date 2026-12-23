// GET /api/stats: what the main page shows. { live, visitors, games }, or { live: null } while no database is connected.
import { LIVE, heatNow, json, now, using, type Ctx, type DB } from "../../server/db";

export const onRequestGet = async ({ request, env, waitUntil }: Ctx) => {
  if (!env.DB) return json({ live: null });
  // One answer is shared by everyone for 20 s, so a busy day doesn't use up the database's free reads.
  const cache = (caches as unknown as { default: Cache }).default, key = new URL("/api/stats", request.url).href, hit = await cache.match(key); if (hit) return hit;
  try { const r = json(await using(env.DB, () => stats(env.DB!)), 200, "public, max-age=20"); waitUntil(cache.put(key, r.clone())); return r; }
  catch { return json({ live: null }); }
};

async function stats(db: DB) {
  const since = now() - LIVE, [live, total, games, countries] = await Promise.all([
    db.prepare("SELECT game, COUNT(*) AS n FROM sessions WHERE last_seen > ? GROUP BY game").bind(since).all<{ game: string; n: number }>(),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM sessions WHERE last_seen > ?").bind(since).first<{ n: number }>(),
    db.prepare("SELECT game, players, stars, votes, comments, heat FROM games WHERE game <> 'lobby'").all<{ game: string; players: number; stars: number; votes: number; comments: number; heat: number }>(),
    db.prepare("SELECT country, n FROM countries ORDER BY n DESC").all<{ country: string; n: number }>(),
  ]);
  return {
    live: { total: total?.n ?? 0, games: Object.fromEntries(live.results.map(r => [r.game, r.n])) },
    visitors: { total: countries.results.reduce((a, c) => a + c.n, 0), countries: countries.results.slice(0, 30) },
    games: Object.fromEntries(games.results.map(({ game, ...g }) => [game, { ...g, heat: Math.round(g.heat / heatNow() * 100) / 100 }])),
  };
}
