// POST /api/ping { vid, game, kind, from?, secs? }: counts visitors and plays.
//   kind "start"  the page was opened (or, for a game on another site, its link was clicked)
//   kind "beat"   still here, or just left; adds "secs", the time on screen since the last message (never more than really passed)
//   kind "back"   the tab is visible again after half an hour or more, which is a new visit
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
    const said = Math.floor(Number(b.secs ?? BEAT)), secs = kind === "beat" && said > 0 ? Math.min(said, BEAT + 30) : 0, gap = "COALESCE((SELECT MIN(?5, MAX(?4 - last_seen, 0)) FROM sessions WHERE vid = ?3 AND game = ?2), 0)";
    const jobs = [db.prepare(`INSERT INTO visits (day, game, vid, opens, secs) VALUES (?1, ?2, ?3, ?6, ${gap}) ON CONFLICT (day, game, vid) DO UPDATE SET opens = opens + excluded.opens, secs = secs + excluded.secs RETURNING opens`).bind(today(), game, vid, t, secs, start)];
    // A visit: arriving, or returning after half an hour without a sign of life. Must come before "sessions" is updated below.
    if (!away && kind !== "beat") jobs.push(db.prepare("INSERT INTO trips (day, vid, n) SELECT ?1, ?2, 1 WHERE NOT EXISTS (SELECT 1 FROM sessions WHERE vid = ?2 AND last_seen > ?3) ON CONFLICT (day, vid) DO UPDATE SET n = n + 1").bind(today(), vid, t - TRIP));
    if (!away) jobs.push(db.prepare("INSERT INTO sessions (vid, game, last_seen) VALUES (?1, ?2, ?3) ON CONFLICT (vid, game) DO UPDATE SET last_seen = excluded.last_seen WHERE ?4 = 0 OR excluded.last_seen - last_seen >= 60").bind(vid, game, t, kind === "beat" ? 1 : 0));      // leaving soon after arriving needn't write this row again
    if (start) {
      const device = /Mobi|Android|iPhone|iPad/i.test(request.headers.get("user-agent") ?? "") ? "phone" : "computer";
      jobs.push(db.prepare("INSERT OR IGNORE INTO visitors (vid, first_seen, country, source, device) VALUES (?, ?, ?, ?, ?)").bind(vid, t, country, sourceOf(String(b.from ?? ""), new URL(request.url).hostname), device));
      if (game !== "lobby") jobs.push(db.prepare("INSERT OR IGNORE INTO players (game, vid) VALUES (?, ?)").bind(game, vid));
    }
    const done = await db.batch(jobs), more = [];
    if (start) {      // running totals, so the main page never has to count every row
      const last = jobs.length - 1, player = game !== "lobby"; if (done[player ? last - 1 : last].meta.changes) more.push(db.prepare("INSERT INTO countries (country, n) VALUES (?, 1) ON CONFLICT (country) DO UPDATE SET n = n + 1").bind(country));
      // popularity: each visitor counts once a day per game, however often they open it
      const first = player && done[last].meta.changes ? 1 : 0, heat = player && (done[0].results?.[0] as { opens?: number } | undefined)?.opens === 1 ? heatNow() : 0;
      if (first || heat) more.push(db.prepare("INSERT INTO games (game, players, heat) VALUES (?1, ?2, ?3) ON CONFLICT (game) DO UPDATE SET players = players + ?2, heat = heat + ?3").bind(game, first, heat));
    }
    if (more.length) await db.batch(more);
  });
  if (Math.random() < 0.02) waitUntil(db.prepare("DELETE FROM sessions WHERE last_seen < ?").bind(t - TRIP - 60).run());
  return none();
};
