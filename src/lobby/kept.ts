// Pictures of added games live in the database, and every look at one there is a counted request. So each build of the live site saves them as plain files, which are free.
// A game added since the last build still gets its picture from the database.
import pics from "virtual:pics";
import { fileOf } from "./picfile";

const saved = new Set(pics);
/** "/api/pic/12?v=3" -> "/pics/12-3.jpg" when this build has it. */
export const kept = (src: string) => saved.has(src) ? `/${fileOf(src)}` : src;
/** If a saved file can't be loaded, ask the database after all. */
addEventListener("error", e => { const i = e.target; if (!(i instanceof HTMLImageElement)) return; const m = /\/pics\/([a-z0-9-]+)-(\d+)\.jpg$/.exec(i.src); if (m) i.src = `/api/pic/${m[1]}${m[2] === "0" ? "" : `?v=${m[2]}`}`; }, true);
