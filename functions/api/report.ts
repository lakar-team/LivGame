// GET /api/report?days=30 with the header "x-stats-key": the numbers behind /stats/. Private: needs the STATS_KEY secret.
import { LIVE, isAway, NAMES, isOwner, json, now, today, using, type Ctx, type DB } from "../../server/db";

export const onRequestGet = async ({ request, env }: Ctx) => {
  if (!env.DB) return json({ error: "no-database" }, 503);
  if (!env.STATS_KEY) return json({ error: "no-key-set" }, 503);
  if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  const d = Number(new URL(request.url).searchParams.get("days")), days = [1, 7, 30, 90].includes(d) ? d : 30;
  return json(await using(env.DB, () => report(env.DB!, days)));
};

async function report(db: DB, days: number) {
  const from = today(days - 1), before = today(days * 2 - 1), start = Math.floor(Date.parse(from + "T00:00:00Z") / 1000), T = now();
  const all = <R>(q: string, ...v: unknown[]) => db.prepare(q).bind(...v).all<R>().then(r => r.results), one = <R>(q: string, ...v: unknown[]) => db.prepare(q).bind(...v).first<R>();
  // Reading a row costs, and this page is reloaded often: go through "visits" and "visitors" as few times as possible, never once per person.
  const [live, cur, prev, games, totals, people, comments, latest] = await Promise.all([
    one<{ n: number }>("SELECT COUNT(DISTINCT vid) AS n FROM sessions WHERE last_seen > ?", T - LIVE),
    one<{ n: number; secs: number; back: number }>("SELECT COUNT(*) AS n, COALESCE(SUM(secs), 0) AS secs, COALESCE(SUM(first < last), 0) AS back FROM (SELECT SUM(secs) AS secs, MIN(day) AS first, MAX(day) AS last FROM visits WHERE day >= ? GROUP BY vid)", from),
    one<{ n: number }>("SELECT COUNT(DISTINCT vid) AS n FROM visits WHERE day >= ? AND day < ?", before, from),
    all<{ game: string; players: number; opens: number; secs: number }>("SELECT game, COUNT(DISTINCT vid) AS players, SUM(opens) AS opens, SUM(secs) AS secs FROM visits WHERE day >= ? GROUP BY game", from),
    all<{ game: string; players: number; stars: number; votes: number }>("SELECT game, players, stars, votes FROM games"),
    all<{ day: string; country: string; source: string; device: string; n: number }>("SELECT date(first_seen, 'unixepoch') AS day, country, source, device, COUNT(*) AS n FROM visitors WHERE first_seen >= ? GROUP BY 1, 2, 3, 4", start),
    all<{ id: number; game: string; kind: string; name: string; body: string; at: number; hidden: number; reports: number }>("SELECT id, game, kind, name, body, at, hidden, (SELECT COUNT(*) FROM reports r WHERE r.id = c.id) AS reports FROM comments c ORDER BY id DESC LIMIT 60"),
    all<{ vid: string; at: number; country: string; source: string; device: string; opens: number }>("WITH l AS MATERIALIZED (SELECT * FROM visitors ORDER BY first_seen DESC LIMIT 100), o AS MATERIALIZED (SELECT vid, SUM(opens) AS opens FROM visits WHERE day >= (SELECT date(MIN(first_seen), 'unixepoch') FROM l) GROUP BY vid) SELECT l.vid, first_seen AS at, country, source, device, COALESCE(o.opens, 0) AS opens FROM l LEFT JOIN o ON o.vid = l.vid ORDER BY first_seen DESC"),
  ]);
  const tally = (k: "day" | "country" | "source" | "device") => { const m = new Map<string, number>(); for (const p of people) m.set(p[k], (m.get(p[k]) ?? 0) + p.n); return [...m].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1)); };
  const freshOn = new Map(tally("day").map(r => [r.k, r.n])), fresh = people.reduce((a, p) => a + p.n, 0);
  // Visits have been counted since the first day in "trips". Before that, and on that day for people without one, each visitor's day counts as one visit.
  const since = (await one<{ d: string | null }>("SELECT MIN(day) AS d FROM trips"))?.d ?? "9999-12-31";
  const perDay = await all<{ day: string; n: number; trips: number; secs: number }>(`SELECT day, SUM(n) AS n, SUM(trips) AS trips, SUM(secs) AS secs FROM (
    SELECT day, 0 AS n, n AS trips, 0 AS secs FROM trips WHERE day >= ?1
    UNION ALL SELECT day, 1, CASE WHEN day <= ?2 AND NOT EXISTS (SELECT 1 FROM trips t WHERE t.day = v.day AND t.vid = v.vid) THEN 1 ELSE 0 END, SUM(secs) FROM visits v WHERE day >= ?1 GROUP BY day, vid) GROUP BY day`, from, since);
  const renamed = await all<{ game: string; name: string }>("SELECT game, name FROM edits WHERE name IS NOT NULL"), added = await all<{ id: number; name: string }>("SELECT id, name FROM added WHERE state = 'live' ORDER BY id"), names: Record<string, string> = { ...NAMES, ...Object.fromEntries(renamed.map(r => [r.game, r.name])), ...Object.fromEntries(added.map(a => [`u-${a.id}`, a.name])) };
  const more = new Map(perDay.map(r => [r.day, r])), g = new Map(games.map(r => [r.game, r])), tot = new Map(totals.map(r => [r.game, r])), lobby = g.get("lobby");
  return {
    days, live: live?.n ?? 0, visitors: cur?.n ?? 0, before: prev?.n ?? 0, fresh, back: cur?.back ?? 0, trips: perDay.reduce((a, r) => a + r.trips, 0), since, secs: cur?.secs ?? 0, mainPage: lobby?.players ?? 0,
    daily: Array.from({ length: days }, (_, i) => { const day = today(days - 1 - i); const m = more.get(day); return { day, n: m?.n ?? 0, fresh: freshOn.get(day) ?? 0, trips: m?.trips ?? 0, secs: m?.secs ?? 0 }; }),
    games: Object.keys(names).filter(k => k !== "lobby").map(k => ({ id: k, name: names[k], away: isAway(k), players: g.get(k)?.players ?? 0, opens: g.get(k)?.opens ?? 0, secs: g.get(k)?.secs ?? 0, allTime: tot.get(k)?.players ?? 0, stars: tot.get(k)?.stars ?? 0, votes: tot.get(k)?.votes ?? 0 })).sort((a, b) => b.players - a.players || b.allTime - a.allTime),
    countries: tally("country").slice(0, 15), sources: tally("source").slice(0, 15), devices: tally("device"), latest, comments: comments.map(c => ({ ...c, game: names[c.game] ?? c.game })),
  };
}
