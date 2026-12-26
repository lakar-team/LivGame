// POST /api/forget { vids } with the header "x-stats-key": removes visitors, such as your own tests, and everything they left. Used by /stats/.
import { retrouble } from "./fault";
import { fresh, heatNow, isOwner, isVid, json, read, using, type Ctx } from "../../server/db";

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503); if (!isOwner(request, env)) return json({ error: "wrong-key" }, 401);
  const b = await read(request, 8000), vids = (Array.isArray(b?.vids) ? b.vids : []).filter((v): v is string => typeof v === "string" && isVid(v)).slice(0, 100); if (!vids.length) return json({ error: "bad" }, 400);
  return using(db, async () => {
    const list = JSON.stringify(vids), mine = "vid IN (SELECT value FROM json_each(?1))", run = (q: string) => db.prepare(q).bind(list);
    const games = (await run(`SELECT game FROM players WHERE ${mine} UNION SELECT game FROM comments WHERE ${mine}`).all<{ game: string }>()).results.map(r => r.game);
    await db.batch([...["visitors", "sessions", "visits", "trips", "players", "ratings", "comments", "reports", "faults"].map(t => run(`DELETE FROM ${t} WHERE ${mine}`)),
      db.prepare("DELETE FROM countries"), db.prepare("INSERT INTO countries (country, n) SELECT country, COUNT(*) FROM visitors GROUP BY country"),
      ...games.map(g => db.prepare("UPDATE games SET players = (SELECT COUNT(*) FROM players WHERE game = ?1), stars = (SELECT COALESCE(SUM(stars), 0) FROM ratings WHERE game = ?1), votes = (SELECT COUNT(*) FROM ratings WHERE game = ?1), comments = (SELECT COUNT(*) FROM comments WHERE game = ?1 AND hidden = 0) WHERE game = ?1").bind(g)), ...games.map(g => retrouble(db, g))]);
    for (const g of games) if (g !== "lobby") {      // popularity again from the visits that are left, each counted at noon of its day
      const days = (await db.prepare("SELECT day, COUNT(*) AS n FROM visits WHERE game = ? GROUP BY day").bind(g).all<{ day: string; n: number }>()).results;
      await db.prepare("UPDATE games SET heat = ? WHERE game = ?").bind(days.reduce((a, d) => a + d.n * heatNow(Date.parse(d.day + "T12:00:00Z") / 1000), 0), g).run();
    }
    waitUntil(fresh(request, "/api/scores", db)); return json({ ok: true });
  });
};
