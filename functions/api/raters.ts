// GET /api/raters?game=ID with the header "x-stats-key": how a game's ratings came in, for the owner's eyes only (see /stats/). Asked for only when the owner opens it.
import { isGame, isOwner, json, using, type Ctx } from "../../server/db";

export const onRequestGet = async ({ request, env }: Ctx) => {
  const db = env.DB, game = new URL(request.url).searchParams.get("game") ?? ""; if (!db) return json({ error: "no-database" }, 503);
  if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401); if (!isGame(game)) return json({ error: "bad" }, 400);
  // The visits are read once for everybody, never once per person.
  const r = await using(db, () => db.prepare(`WITH r AS MATERIALIZED (SELECT vid, stars, at FROM ratings WHERE game = ?1 ORDER BY at DESC LIMIT 500),
    v AS MATERIALIZED (SELECT vid, SUM(secs) AS secs, COUNT(DISTINCT CASE WHEN game <> 'lobby' THEN game END) AS games, COUNT(DISTINCT day) AS days FROM visits WHERE vid IN (SELECT vid FROM r) GROUP BY vid)
    SELECT r.stars, r.at, p.first_seen AS came, p.country, p.device, p.source, COALESCE(v.secs, 0) AS secs, COALESCE(v.games, 0) AS games, COALESCE(v.days, 0) AS days FROM r LEFT JOIN visitors p ON p.vid = r.vid LEFT JOIN v ON v.vid = r.vid ORDER BY r.at DESC`).bind(game).all());
  return json({ list: r.results });
};
