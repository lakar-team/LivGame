// The categories in cats.json. One with a "season" (first and last day, MM-DD) stands out while it lasts and is left out of the row the rest of the year; its address keeps working.
// One with "words" also takes every game that mentions one of them, whatever categories were ticked.
import list from "./cats.json";
export interface Cat { id: string; slug: string; name: string; title: string; text?: string; season?: string[]; words?: string }
export const cats: Cat[] = list;
export function inSeason(c: Cat, d = new Date()) {
  if (!c.season) return false; const day = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, [from, to] = c.season;
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}
export const catsOf = (ticked: string[], words: string) => [...ticked, ...cats.filter(c => c.words && !ticked.includes(c.id) && new RegExp(`\\b(${c.words})\\b`, "i").test(words)).map(c => c.id)];
