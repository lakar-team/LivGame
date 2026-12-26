// The games in the code (src/games and src/lobby/found.json) as /stats/ edits them. What the owner changes is kept in the table "edits";
// everything they left alone stays empty there and keeps following the code.
import found from "../src/lobby/found.json";
import { slugOf } from "../src/lobby/pages";
import circus from "../src/games/livgame/game.json";
import demon from "../src/games/demon-hunter/game.json";
import longshot from "../src/games/longshot/game.json";
import { picture, same } from "./added";
import { type DB } from "./db";

export interface Our { id: string; slug: string; url: string; name: string; about: string; story: string; maker: string; link: string; cats: string; here: boolean }
/** One row of the table: null means "as in the code". */
export interface Edit { game: string; name: string | null; about: string | null; story: string | null; maker: string | null; link: string | null; cats: string | null; off: number; pic_at: number | null; url: string | null }
export const EDIT = "SELECT game, name, about, story, maker, link, cats, off, CASE WHEN pic IS NULL THEN NULL ELSE pic_at END AS pic_at, url FROM edits";

interface Listed { id: string; name: string; description: string; play: string; by: string; maker?: string; post: string; cats: string[]; off?: boolean }
export const ours: Our[] = [
  ...[circus, demon, longshot].map(g => ({ id: g.slug, slug: g.slug, url: g.path, name: g.name, about: g.description, story: "", maker: "", link: "", cats: g.cats.join(","), here: true })),
  ...(found as Listed[]).filter(f => !f.off).map(f => ({ id: f.id, slug: slugOf(f.id), url: f.play, name: f.name, about: f.description, story: "", maker: f.maker ?? `@${f.by}`, link: f.post, cats: f.cats.join(","), here: false })),
];
export const our = (id: string) => ours.find(g => g.id === id);
export const pictureOf = (e: Edit) => e.pic_at === null ? "" : picture(e.game, e.pic_at);
/** Is this link already used by another listed or waiting game? "me" is the game that may keep it. */
export async function taken(db: DB, url: string, me = "") {
  const key = same(url), moved = (await db.prepare("SELECT game, url FROM edits WHERE url IS NOT NULL").all<{ game: string; url: string }>()).results;
  return ours.some(g => g.id !== me && !g.here && same(g.url) === key) || moved.some(e => e.game !== me && same(e.url) === key) || !!await db.prepare("SELECT 1 AS n FROM added WHERE key = ? AND state <> 'off' AND id <> ?").bind(key, Number(/^u-(\d+)$/.exec(me)?.[1] ?? 0)).first();
}
