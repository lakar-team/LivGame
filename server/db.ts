// Shared by the functions in functions/api/. (Files in functions/ become web addresses, so shared code lives here.)
import found from "../src/lobby/found.json";
import circus from "../src/games/livgame/game.json";
import demon from "../src/games/demon-hunter/game.json";
import longshot from "../src/games/longshot/game.json";

export interface Stmt { bind(...v: unknown[]): Stmt; run(): Promise<{ meta: { changes: number } }>; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> }
export interface DB { prepare(q: string): Stmt; batch(s: Stmt[]): Promise<{ meta: { changes: number }; results?: unknown[] }[]> }
/** The live chat room, a separate project in chat/. */
export interface Rooms { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }
export interface Env { DB?: DB; CHAT?: Rooms; STATS_KEY?: string; ASSETS?: { fetch(r: Request): Promise<Response> } }
export interface Ctx { request: Request; env: Env; waitUntil(p: Promise<unknown>): void; params?: Record<string, string | string[]>; next?(): Promise<Response> }

/** Games played on this site. A new one must be added here, or its visits are refused. */
export const HERE = [circus.slug, demon.slug, longshot.slug];
/** Games on other people's sites: we only see that they were opened from here. */
export const AWAY = found.map(f => f.id);
const GAMES = new Set([...HERE, ...AWAY]);
/** A game someone added through /add/: "u-" and its number. Whether it is live is checked when it is opened. */
export const isAdded = (g: string) => /^u-\d{1,9}$/.test(g);
export const isAway = (g: string) => AWAY.includes(g) || isAdded(g);
export const isGame = (g: string) => GAMES.has(g) || isAdded(g);
export const isPage = (g: string) => g === "lobby" || isGame(g);
export const isVid = (v: string) => /^[a-z0-9-]{16,64}$/.test(v);
export const NAMES: Record<string, string> = Object.fromEntries([...[circus, demon, longshot].map(g => [g.slug, g.name]), ...found.map(f => [f.id, f.name]), ["lobby", "Main page"]]);

export const BEAT = 300;                // a page says "still here" every 5 minutes (the same number is in public/hub.js)
export const LIVE = BEAT + 30;      // and counts as "here now" for this long after
export const TRIP = 1800;             // coming back after half an hour away is a new visit
export const now = () => Math.floor(Date.now() / 1000);
export const today = (back = 0) => new Date(Date.now() - back * 864e5).toISOString().slice(0, 10);
export const json = (o: unknown, status = 200, cache = "no-store") => text(JSON.stringify(o), status, cache);
/** The same for an answer that is already written out. */
export const text = (s: string, status = 200, cache = "no-store") => new Response(s, { status, headers: { "content-type": "application/json", "cache-control": cache } });

/** Networks of cloud companies: link checkers, search engines, scripts and AI agents, not people at home or on a phone.
    Leave out Cloudflare, Akamai and Fastly: iPhones with Private Relay and some VPNs come through them. */
const CLOUDS = new Set([32934, 63293, 16509, 14618, 15169, 396982, 8075, 31898, 14061, 24940, 213230, 16276, 63949, 20473, 45102, 37963, 132203, 45090, 136907, 138699, 396986, 399358]);
//                      Meta          Amazon        Google         Microsoft Oracle DigitalOcean Hetzner OVH Linode Vultr Alibaba     Tencent        Huawei  ByteDance       Anthropic
export const isMachine = (request: Request) => CLOUDS.has(Number((request as unknown as { cf?: { asn?: number } }).cf?.asn));

/** Recent interest in a game, halving every 5 days. An open adds heatNow() to a running sum; dividing the sum by heatNow() later gives the faded value, so old rows never need updating. */
export const heatNow = (at = now()) => 2 ** ((at - 1798000000) / (5 * 86400));

/** The tables. schema.sql is the readable copy; change both together. */
export const TABLES = [
  "CREATE TABLE IF NOT EXISTS visitors (vid TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, country TEXT NOT NULL, source TEXT NOT NULL, device TEXT NOT NULL) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS sessions (vid TEXT NOT NULL, game TEXT NOT NULL, last_seen INTEGER NOT NULL, PRIMARY KEY (vid, game)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, game TEXT NOT NULL, vid TEXT NOT NULL, opens INTEGER NOT NULL DEFAULT 0, secs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, game, vid)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS trips (day TEXT NOT NULL, vid TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, vid)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS players (game TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY (game, vid)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS ratings (game TEXT NOT NULL, vid TEXT NOT NULL, stars INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (game, vid)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS games (game TEXT PRIMARY KEY, players INTEGER NOT NULL DEFAULT 0, stars INTEGER NOT NULL DEFAULT 0, votes INTEGER NOT NULL DEFAULT 0, comments INTEGER NOT NULL DEFAULT 0, heat REAL NOT NULL DEFAULT 0, trouble TEXT NOT NULL DEFAULT '') WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS countries (country TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY, game TEXT NOT NULL, vid TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS idx_comments_game ON comments (game, hidden, id)",
  "CREATE INDEX IF NOT EXISTS idx_comments_vid ON comments (vid, at)",
  "CREATE TABLE IF NOT EXISTS reports (id INTEGER NOT NULL, vid TEXT NOT NULL, PRIMARY KEY (id, vid)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS added (id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT NOT NULL, key TEXT NOT NULL, name TEXT NOT NULL, about TEXT NOT NULL, story TEXT NOT NULL, maker TEXT NOT NULL, link TEXT NOT NULL, cats TEXT NOT NULL, contact TEXT NOT NULL, vid TEXT NOT NULL, at INTEGER NOT NULL, state TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'maker')",
  "CREATE TABLE IF NOT EXISTS pics (id INTEGER PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, body TEXT NOT NULL, contact TEXT NOT NULL, vid TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS faults (vid TEXT NOT NULL, game TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (vid, game)) WITHOUT ROWID",
  "CREATE INDEX IF NOT EXISTS idx_faults_game ON faults (game)",
  "CREATE TABLE IF NOT EXISTS edits (game TEXT PRIMARY KEY, name TEXT, about TEXT, story TEXT, maker TEXT, link TEXT, cats TEXT, off INTEGER NOT NULL DEFAULT 0, pic TEXT, pic_at INTEGER, url TEXT)",
  "CREATE TABLE IF NOT EXISTS kept (k TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID",
];
/** Columns added after a table already existed on the live site. They are also in TABLES, for a new database. */
const COLUMNS = ["ALTER TABLE added ADD COLUMN role TEXT NOT NULL DEFAULT 'maker'", "ALTER TABLE pics ADD COLUMN at INTEGER NOT NULL DEFAULT 0", "ALTER TABLE games ADD COLUMN trouble TEXT NOT NULL DEFAULT ''", "ALTER TABLE edits ADD COLUMN url TEXT"];
/** Run something against the database, first adding whatever tables or columns it turns out to lack. */
export async function using<T>(db: DB, f: () => Promise<T>): Promise<T> {
  try { return await f(); } catch (e) {
    if (/no such table/i.test(String(e))) await db.batch(TABLES.map(t => db.prepare(t)));
    else if (/no such column|no column named/i.test(String(e))) for (const c of COLUMNS) await db.prepare(c).run().catch(x => { if (!/duplicate column/i.test(String(x))) throw x; });
    else throw e;
    return f();
  }
}
/** Answers many visitors with one read of the database: the answer is shared for as long as its cache-control says.
    A copy is kept for a week, for when the database can't answer (the free plan stops for the day after 5 million rows read). */
export async function shared({ request, waitUntil }: Ctx, path: string, make: () => Promise<Response>): Promise<Response> {
  const cache = (caches as unknown as { default: Cache }).default, key = new URL(path, request.url).href, spare = new URL("/kept" + path, request.url).href, hit = await cache.match(key); if (hit) return hit;
  const lasting = (r: Response, control: string) => { const c = new Response(r.body, r); c.headers.set("cache-control", control); return c; };
  try {
    const r = await make(); if (r.ok) waitUntil(Promise.all([cache.put(key, r.clone()), cache.put(spare, lasting(r.clone(), "public, max-age=604800"))])); return r;
  } catch (e) { const old = await cache.match(spare); if (!old) throw e; return lasting(old, "public, max-age=30"); }
}
/** An answer worked out once and stored as one row, because every part of the world has its own cache and would otherwise read all the games again. */
export async function kept(db: DB, k: string, secs: number, make: () => Promise<unknown>): Promise<string> {
  const old = await db.prepare("SELECT body, at FROM kept WHERE k = ?").bind(k).first<{ body: string; at: number }>(); if (old && now() - old.at < secs) return old.body;
  const at = now(), body = JSON.stringify(await make()); await db.prepare("INSERT INTO kept (k, body, at) VALUES (?1, ?2, ?3) ON CONFLICT (k) DO UPDATE SET body = ?2, at = ?3").bind(k, body, at).run().catch(() => {});      // no writes left today, or too long for one row: still a good answer
  return body;
}
/** Forget an answer after a change, so whoever made it sees it. Other parts of the world follow within five minutes. */
export const fresh = async (request: Request, path: string, db: DB) => { await using(db, () => db.prepare("DELETE FROM kept WHERE k = ?").bind(path).run()); return (caches as unknown as { default: Cache }).default.delete(new URL(path, request.url).href); };
/** How long shared answers last: the edge keeps them for five minutes, a browser half a minute. */
export const SLOW = "public, max-age=30, s-maxage=300";
/** The owner's key, sent as a header. */
export function isOwner(request: Request, env: Env) {
  const a = request.headers.get("x-stats-key") ?? "", b = env.STATS_KEY ?? ""; if (!b) return false;
  let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0;
}
/** Reads a small JSON body sent by one of our own pages; null if it is anything else. */
export async function read(request: Request, max = 2000): Promise<Record<string, unknown> | null> {
  const from = request.headers.get("origin"); if (!from || from !== new URL(request.url).origin) return null;
  try { const b = JSON.parse((await request.text()).slice(0, max)); return b && typeof b === "object" ? b : null; } catch { return null; }
}
