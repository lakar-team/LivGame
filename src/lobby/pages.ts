// Every address that can be shared, with the title, text and picture it shows on Threads, WhatsApp and so on.
// Used when building (vite.config.ts) and by tools/share-pictures.cjs, so keep browser code out of here.
import found from "./found.json";
import { cats, catsOf } from "./cats";
import circus from "../games/livgame/game.json";
import demon from "../games/demon-hunter/game.json";
import longshot from "../games/longshot/game.json";

export const ORIGIN = "https://livgame.pages.dev";
/** /g/<slug>/ of a game: its id without the "x-" that marks games on other sites. */
export const slugOf = (id: string) => id.replace(/^x-/, "");

export interface Share { path: string; title: string; text: string; image: string }
const games = [...[circus, demon, longshot].map(g => ({ id: g.slug, name: g.name, description: g.description, cats: g.cats })), ...(found as { id: string; name: string; description: string; cats: string[]; off?: boolean }[]).filter(f => !f.off)].map(g => ({ ...g, cats: catsOf(g.cats, `${g.name} ${g.description}`) }));

export const shares: Share[] = [
  ...games.map(g => ({ path: `g/${slugOf(g.id)}/`, title: `Play ${g.name}`, text: `${g.description} Plays in your browser.`, image: `og/${slugOf(g.id)}.jpg` })),
  ...cats.map(c => {
    const names = games.filter(g => g.cats.includes(c.id)).map(g => g.name), some = names.slice(-3);
    return { path: `c/${c.slug}/`, title: `${c.title} you can play in your browser`, text: c.text ?? `${some.join(", ")}${names.length > 3 ? " and more" : ""}. Pick one and play.`, image: `og/c-${c.slug}.jpg` };
  }),
];
