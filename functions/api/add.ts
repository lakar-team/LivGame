// POST /api/add { vid, url, name, about, story, maker, link, cats, contact, pic, role, agree }: someone adds a game. It waits for the owner (see /stats/).
// GET  /api/add (header "x-vid"): the games this browser added and where they stand.
import { isVid, json, now, read, using, type Ctx } from "../../server/db";
import { CATS, STORY, line, lines, same, slugFor, webAddress, type Added } from "../../server/added";
import found from "../../src/lobby/found.json";

const PER_DAY = 25, WAITING = 200, PIC = 140_000;
export const onRequestGet = async ({ request, env }: Ctx) => {
  const db = env.DB, vid = request.headers.get("x-vid") ?? ""; if (!db) return json({ error: "off" }, 503); if (!isVid(vid)) return json({ error: "bad" }, 400);
  const r = await using(db, () => db.prepare("SELECT id, name, state FROM added WHERE vid = ? ORDER BY id DESC LIMIT 20").bind(vid).all<Added>());
  return json({ list: r.results.map(g => ({ name: g.name, state: g.state, slug: g.state === "live" ? slugFor(g) : "" })) });
};
export const onRequestPost = async ({ request, env }: Ctx) => {
  const db = env.DB; if (!db) return json({ error: "off" }, 503);
  const b = await read(request, PIC + 8000); if (!b) return json({ error: "bad" }, 400);
  const vid = String(b.vid ?? ""), t = now(), url = webAddress(b.url), link = b.link ? webAddress(b.link) : null; if (!isVid(vid) || b.agree !== true) return json({ error: "bad" }, 400);
  if (!url || url.hostname === new URL(request.url).hostname) return json({ error: "address" }, 400); if (b.link && !link) return json({ error: "link" }, 400);
  const name = line(b.name, 60), about = line(b.about, 160), story = lines(b.story, STORY), maker = line(b.maker, 40), contact = line(b.contact, 100), role = String(b.role), kinds = (Array.isArray(b.cats) ? b.cats : []).filter((c): c is string => CATS.includes(c)).slice(0, 3);
  if (role !== "maker" && role !== "finder") return json({ error: "bad" }, 400);
  if (name.length < 2 || about.length < 10 || maker.length < 2) return json({ error: "missing" }, 400);
  const pic = b.pic ? /^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+/]+={0,2})$/.exec(String(b.pic))?.[1] ?? "" : null; if (pic === "" || (pic && pic.length > PIC)) return json({ error: "picture" }, 400);
  const key = same(url.href); if (found.some(f => !(f as { off?: boolean }).off && same(f.play) === key)) return json({ error: "already" }, 409);
  return using(db, async () => {
    if (!await db.prepare("SELECT 1 AS ok FROM visitors WHERE vid = ?").bind(vid).first()) return json({ error: "bad" }, 403);
    const n = await db.prepare("SELECT (SELECT COUNT(*) FROM added WHERE key = ?1 AND state <> 'off') AS dup, (SELECT COUNT(*) FROM added WHERE vid = ?2 AND at > ?3) AS mine, (SELECT COUNT(*) FROM added WHERE state = 'new') AS waiting").bind(key, vid, t - 86400).first<{ dup: number; mine: number; waiting: number }>();
    if (n?.dup) return json({ error: "already" }, 409); if (n && n.waiting >= WAITING) return json({ error: "full" }, 429); if (n && n.mine >= PER_DAY) return json({ error: "enough" }, 429);
    const g = await db.prepare("INSERT INTO added (url, key, name, about, story, maker, link, cats, contact, role, vid, at, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new') RETURNING id").bind(url.href, key, name, about, story, maker, link?.href ?? "", kinds.join(","), contact, role, vid, t).first<{ id: number }>();
    if (pic && g) await db.prepare("INSERT INTO pics (id, data) VALUES (?, ?)").bind(g.id, pic).run();
    return json({ ok: true });
  });
};
