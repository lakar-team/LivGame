// GET /api/stats            -> { live: { total, games }, visitors: { total, countries } }  (public)
// GET /api/stats?key=SECRET -> the same plus per-game and per-day unique visitors (needs the STATS_KEY environment variable)
interface D1Stmt { bind(...v: unknown[]): D1Stmt; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> }
interface D1 { prepare(q: string): D1Stmt }
interface Env { DB?: D1; STATS_KEY?: string }

const LIVE_SECONDS = 75;   // a visitor counts as "here now" for 75 s after their last heartbeat (sent every 30 s)
const json = (o: unknown, cache: string) => new Response(JSON.stringify(o), { headers: { "content-type": "application/json", "cache-control": cache } });

export const onRequestGet = async (ctx: { request: Request; env: Env }) => {
  // No database bound, or its tables not created yet: answer "no data" rather than an error.
  try { return await stats(ctx); } catch { return json({ live: null }, "no-store"); }
};

async function stats({ request, env }: { request: Request; env: Env }) {
  if (!env.DB) return json({ live: null }, "no-store");
  const db = env.DB, now = Math.floor(Date.now() / 1000), since = now - LIVE_SECONDS;
  const perGame = await db.prepare("SELECT game, COUNT(*) AS n FROM sessions WHERE last_seen > ? GROUP BY game").bind(since).all<{ game: string; n: number }>();
  const total = await db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM sessions WHERE last_seen > ?").bind(since).first<{ n: number }>();
  const all = await db.prepare("SELECT COUNT(*) AS n FROM visitors").first<{ n: number }>();
  let countries: { country: string; n: number }[] = [];
  try { countries = (await db.prepare("SELECT COALESCE(country, 'XX') AS country, COUNT(*) AS n FROM visitors GROUP BY 1 ORDER BY n DESC LIMIT 30").all<{ country: string; n: number }>()).results; } catch { /* country column not added yet */ }
  const out: Record<string, unknown> = {
    live: { total: total?.n ?? 0, games: Object.fromEntries(perGame.results.map(r => [r.game, r.n])) },
    visitors: { total: all?.n ?? 0, countries },
  };

  const key = new URL(request.url).searchParams.get("key") || "";
  if (env.STATS_KEY && key.length === env.STATS_KEY.length && key === env.STATS_KEY) {
    const day = new Date().toISOString().slice(0, 10), dayStart = Math.floor(Date.parse(day + "T00:00:00Z") / 1000);
    const [today, games, days] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS n FROM visitors WHERE first_seen >= ?").bind(dayStart).first<{ n: number }>(),
      db.prepare("SELECT game, COUNT(DISTINCT vid) AS n FROM visits GROUP BY game ORDER BY n DESC").all<{ game: string; n: number }>(),
      db.prepare("SELECT day, COUNT(DISTINCT vid) AS n FROM visits GROUP BY day ORDER BY day DESC LIMIT 14").all<{ day: string; n: number }>(),
    ]);
    out.unique = { newToday: today?.n ?? 0, perGame: games.results, daily: days.results };
    return json(out, "no-store");
  }
  return json(out, "public, max-age=10");
}
