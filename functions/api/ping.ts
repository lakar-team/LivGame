// POST /api/ping { vid, game } — a visitor's heartbeat (sent on load, then every 30 s while the tab is visible).
// Stores a random id from the visitor's browser and the 2-letter country Cloudflare reports for the request (never the IP).
// If the D1 database is not bound yet this does nothing.
interface D1Stmt { bind(...v: unknown[]): D1Stmt }
interface D1 { prepare(q: string): D1Stmt; batch(s: D1Stmt[]): Promise<unknown>; }
interface Env { DB?: D1 }

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!env.DB) return new Response(null, { status: 204 });
  let body: { vid?: unknown; game?: unknown };
  try { body = JSON.parse((await request.text()).slice(0, 512)); } catch { return new Response(null, { status: 400 }); }
  const vid = String(body.vid ?? ""), game = String(body.game ?? "");
  if (!/^[a-z0-9-]{16,64}$/.test(vid) || !/^[a-z0-9-]{1,32}$/.test(game)) return new Response(null, { status: 400 });

  const now = Math.floor(Date.now() / 1000), day = new Date().toISOString().slice(0, 10);
  const c = String((request as unknown as { cf?: { country?: string } }).cf?.country ?? "").toUpperCase();
  const country = /^[A-Z0-9]{2}$/.test(c) ? c : "XX";                                  // XX = unknown
  const db = env.DB;
  const rest = [
    db.prepare("INSERT INTO sessions (vid, game, last_seen) VALUES (?, ?, ?) ON CONFLICT (vid, game) DO UPDATE SET last_seen = excluded.last_seen").bind(vid, game, now),
    db.prepare("INSERT OR IGNORE INTO visits (day, game, vid) VALUES (?, ?, ?)").bind(day, game, vid),
  ];
  try {
    await db.batch([db.prepare("INSERT OR IGNORE INTO visitors (vid, first_seen, country) VALUES (?, ?, ?)").bind(vid, now, country), ...rest]);
  } catch {
    // A database created before the country column existed: keep counting without it.
    await db.batch([db.prepare("INSERT OR IGNORE INTO visitors (vid, first_seen) VALUES (?, ?)").bind(vid, now), ...rest]);
  }
  if (Math.random() < 0.01) waitUntil(env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE last_seen < ?").bind(now - 86400)]));
  return new Response(null, { status: 204 });
};
