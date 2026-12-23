// POST /api/ping { vid, game } — a visitor's heartbeat (sent on load, then every 30 s while the tab is visible).
// Stores only a random id from the visitor's browser. If the D1 database is not bound yet this does nothing.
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
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO visitors (vid, first_seen) VALUES (?, ?)").bind(vid, now),
    env.DB.prepare("INSERT INTO sessions (vid, game, last_seen) VALUES (?, ?, ?) ON CONFLICT (vid, game) DO UPDATE SET last_seen = excluded.last_seen").bind(vid, game, now),
    env.DB.prepare("INSERT OR IGNORE INTO visits (day, game, vid) VALUES (?, ?, ?)").bind(day, game, vid),
  ]);
  if (Math.random() < 0.01) waitUntil(env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE last_seen < ?").bind(now - 86400)]));
  return new Response(null, { status: 204 });
};
