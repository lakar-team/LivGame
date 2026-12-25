// POST /api/ping { vid, game, kind, from? }: counts visitors and plays.
//   kind "start"  the page was opened (or, for a game on another site, its link was clicked)
//   kind "beat"   still here; adds the time since the last message
//   kind "back"   the tab is visible again; the time away is not counted
// Keeps a random id from the visitor's browser, the country Cloudflare reports, phone or computer, and the site they came from. Never the IP address.
import { BEAT, TRIP, isAdded, isAway, isMachine, heatNow, isPage, isVid, now, read, today, using, type Ctx } from "../../server/db";
import { liveOne } from "../../server/added";

const none = (status = 204) => new Response(null, { status });
/** "www.threads.com" or a ?ref= tag -> a short name. Our own site and empty values count as direct. */
function sourceOf(from: string, host: string) {
  let s = from.toLowerCase().trim(); try { s = new URL(s).hostname; } catch { /* a ?ref= tag */ }
  s = s.replace(/^(www|l|lm|m)\./, "").replace(/[^a-z0-9.-]/g, "").slice(0, 40); if (!s || s === host) return "direct";
  return /(^|\.)threads\.(net|com)$/.test(s) ? "threads" : /(^|\.)instagram\.com$/.test(s) ? "instagram" : /^(t\.co|x\.com|twitter\.com)$/.test(s) ? "x" : /(^|\.)google\./.test(s) ? "google" : s;
}

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db || isMachine(request)) return none();      // visits from data centres are not people
  const b = await read(request); if (!b) return none(400);
  const vid = String(b.vid ?? ""), game = String(b.game ?? ""), kind = String(b.kind ?? "");
  if (!isVid(vid) || !isPage(game) || !["start", "beat", "back"].includes(kind)) return none(400);
  const t = now(), start = kind === "start" ? 1 : 0, away = isAway(game); if (away && !start) return none(400);

  await using(db, async () => {
    if (isAdded(game) && !await liveOne(db, Number(game.slice(2)))) return;
    const c = String((request as unknown as { cf?: { country?: string } }).cf?.country ?? "").toUpperCase(), country = /^[A-Z0-9]{2}$/.test(c) ? c : "XX";      // XX = unknown
    const gap = "COALESCE((SELECT CASE WHEN ?5 = 1 AND ?4 - last_seen BETWEEN 0 AND " + (BEAT + 30) + " THEN ?4 - last_seen ELSE 0 END FROM sessions WHERE vid = ?3 AND game = ?2), 0)";
    const jobs = [db.prepare(`INSERT INTO visits (day, game, vid, opens, secs) VALUES (?1, ?2, ?3, ?6, ${gap}) ON CONFLICT (day, game, vid) DO UPDATE SET opens = opens + excluded.opens, secs = secs + excluded.secs RETURNING opens`).bind(today(), game, vid, t, kind === "beat" ? 1 : 0, start)];
    // A visit: arriving, or returning after half an hour without a sign of life. Must come before "sessions" is updated below.
    if (!away && kind !== "beat") jobs.push(db.prepare("INSERT INTO trips (day, vid, n) SELECT ?1, ?2, 1 WHERE NOT EXISTS (SELECT 1 FROM sessions WHERE vid = ?2 AND last_seen > ?3) ON CONFLICT (day, vid) DO UPDATE SET n = n + 1").bind(today(), vid, t - TRIP));
    if (!away) jobs.push(db.prepare("INSERT INTO sessions (vid, game, last_seen) VALUES (?, ?, ?) ON CONFLICT (vid, game) DO UPDATE SET last_seen = excluded.last_seen").bind(vid, game, t));
    if (start) {
      const device = /Mobi|Android|iPhone|iPad/i.test(request.headers.get("user-agent") ?? "") ? "phone" : "computer";
      jobs.push(db.prepare("INSERT OR IGNORE INTO visitors (vid, first_seen, country, source, device) VALUES (?, ?, ?, ?, ?)").bind(vid, t, country, sourceOf(String(b.from ?? ""), new URL(request.url).hostname), device));
      jobs.push(db.prepare("INSERT OR IGNORE INTO players (game, vid) VALUES (?, ?)").bind(game, vid));
    }
    const done = await db.batch(jobs), more = [];
    if (start) {      // running totals, so the main page never has to count every row
      if (done[jobs.length - 2].meta.changes) more.push(db.prepare("INSERT INTO countries (country, n) VALUES (?, 1) ON CONFLICT (country) DO UPDATE SET n = n + 1").bind(country));
      if (done[jobs.length - 1].meta.changes) more.push(db.prepare("INSERT INTO games (game, players) VALUES (?, 1) ON CONFLICT (game) DO UPDATE SET players = players + 1").bind(game));
    }
    // popularity: each visitor counts once a day per game, however often they open it
    if (start && game !== "lobby" && (done[0].results?.[0] as { opens?: number } | undefined)?.opens === 1) more.push(db.prepare("UPDATE games SET heat = heat + ? WHERE game = ?").bind(heatNow(), game));
    if (more.length) await db.batch(more);
  });
  if (Math.random() < 0.02) waitUntil(db.prepare("DELETE FROM sessions WHERE last_seen < ?").bind(t - 3600).run());
  return none();
};
