// GET  /api/comments?game=ID (header "x-vid": the visitor's id): { sum, list }, newest first
// POST /api/comments { vid, game, kind, name, text }: add one. Shown straight away
// POST /api/comments { vid, remove: ID } takes back your own; { vid, report: ID } flags someone else's. Three reports hide a comment
import { fresh, isGame, isVid, json, now, read, using, type Ctx, type DB } from "../../server/db";

const KINDS = ["like", "dislike", "idea"], PER_DAY = 5, SITE_PER_DAY = 300, REPORTS = 3, MAX = 300;
const tidy = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, " ").replace(/\n{2,}/g, "\n").replace(/ {2,}/g, " ").trim().slice(0, n);
const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|gg|ru|cn|xyz|top|shop|site|app|dev|ai|me|co|info|link|click)\b/i;
export const recount = (db: DB, game: string) => db.prepare("UPDATE games SET comments = (SELECT COUNT(*) FROM comments WHERE game = ?1 AND hidden = 0) WHERE game = ?1").bind(game);

export const onRequestGet = async ({ request, env }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503);
  const game = new URL(request.url).searchParams.get("game") ?? "", vid = request.headers.get("x-vid") ?? ""; if (!isGame(game)) return json({ error: "bad" }, 400);
  return using(db, async () => {
    const [sum, list] = await Promise.all([
      db.prepare("SELECT kind, COUNT(*) AS n FROM comments WHERE game = ? AND hidden = 0 GROUP BY kind").bind(game).all<{ kind: string; n: number }>(),
      db.prepare("SELECT id, kind, name, body, at, vid = ?2 AS mine FROM comments WHERE game = ?1 AND hidden = 0 ORDER BY id DESC LIMIT 60").bind(game, vid).all(),
    ]);
    return json({ sum: Object.fromEntries(sum.results.map(r => [r.kind, r.n])), list: list.results });
  });
};

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503);
  const b = await read(request); if (!b) return json({ error: "bad" }, 400); const vid = String(b.vid ?? ""), t = now(); if (!isVid(vid)) return json({ error: "bad" }, 400);
  return using(db, async () => {
    const id = Number(b.remove ?? b.report);
    if (b.remove !== undefined || b.report !== undefined) {
      const c = Number.isInteger(id) ? await db.prepare("SELECT game, vid FROM comments WHERE id = ? AND hidden = 0").bind(id).first<{ game: string; vid: string }>() : null; if (!c) return json({ error: "gone" }, 404);
      if (b.remove !== undefined) { if (c.vid !== vid) return json({ error: "bad" }, 403); await db.batch([db.prepare("DELETE FROM comments WHERE id = ?").bind(id), db.prepare("DELETE FROM reports WHERE id = ?").bind(id), recount(db, c.game)]); return json({ ok: true }); }
      if (!await db.prepare("SELECT 1 AS ok FROM visitors WHERE vid = ?").bind(vid).first()) return json({ error: "bad" }, 403);
      await db.batch([db.prepare("INSERT OR IGNORE INTO reports (id, vid) VALUES (?, ?)").bind(id, vid), db.prepare("UPDATE comments SET hidden = 1 WHERE id = ?1 AND (SELECT COUNT(*) FROM reports WHERE id = ?1) >= ?2").bind(id, REPORTS), recount(db, c.game)]);
      return json({ ok: true });
    }
    const game = String(b.game ?? ""), kind = String(b.kind ?? ""), name = tidy(b.name, 24).replace(/\n/g, " ") || "Someone", text = tidy(b.text, MAX);
    if (!isGame(game) || !KINDS.includes(kind) || text.length < 2) return json({ error: "bad" }, 400);
    if (LINK.test(text) || LINK.test(name)) return json({ error: "link" }, 400);
    if (!await db.prepare("SELECT 1 AS ok FROM players WHERE game = ? AND vid = ?").bind(game, vid).first()) return json({ error: "play-first" }, 409);
    const n = await db.prepare("SELECT (SELECT COUNT(*) FROM comments WHERE vid = ?1 AND at > ?2) AS mine, (SELECT COUNT(*) FROM comments WHERE id > (SELECT COALESCE(MAX(id), 0) - ?3 FROM comments) AND at > ?2) AS site").bind(vid, t - 86400, SITE_PER_DAY).first<{ mine: number; site: number }>();
    if (n && (n.mine >= PER_DAY || n.site >= SITE_PER_DAY)) return json({ error: "enough" }, 429);
    await db.batch([db.prepare("INSERT INTO comments (game, vid, kind, name, body, at) VALUES (?, ?, ?, ?, ?, ?)").bind(game, vid, kind, name, text, t), recount(db, game)]);
    waitUntil(fresh(request, "/api/scores", db));
    return json({ ok: true });
  });
};
