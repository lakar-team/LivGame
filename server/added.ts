// Games people added through /add/. They wait as "new" until the owner puts them "live" on /stats/; "off" takes one down again.
import cats from "../src/lobby/cats.json";
import { type DB } from "./db";

export interface Added { id: number; url: string; name: string; about: string; story: string; maker: string; link: string; cats: string; at: number; state: "new" | "live" | "off" }
export const CATS = cats.map(c => c.id).filter(c => c !== "here" && c !== "new");      // the two nobody picks: made here, and the newest;
/** /g/<number>-<name>/ is the address of an added game. */
export const slugFor = (g: { id: number; name: string }) => `${g.id}-${g.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "game"}`;
/** A new picture gets a new address, so nobody keeps seeing the old one. */
export const picture = (id: number | string, at: number) => `/api/pic/${id}${at ? `?v=${at}` : ""}`;
export const liveOne = (db: DB, id: number) => db.prepare("SELECT id, url, name, about, maker, link, cats, at, state FROM added WHERE id = ? AND state = 'live'").bind(id).first<Added>();
/** One line of plain text: no control or invisible characters. */
export const line = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
/** Longer text that keeps its line breaks. */
export const lines = (v: unknown, n: number) => String(v ?? "").split(/\r?\n/).map(l => line(l, n)).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
export const STORY = 1000;
/** Longest picture we keep, and the check for one sent as a data: address: its base64 text, or null when it isn't a JPEG of that size. */
export const PIC = 140_000;
/** Pictures are made this small in the browser (public/shrink.js); longer ones are from before that. */
export const SMALL = 64_000;
export const jpeg = (v: unknown) => { const p = /^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+/]+={0,2})$/.exec(String(v))?.[1]; return p && p.length <= PIC ? p : null; };
/** A public https address, or null. Refuses bare numbers (IP addresses), ports, passwords and names that only work inside a network. */
export function webAddress(v: unknown): URL | null {
  let s = String(v ?? "").trim(); if (!s || s.length > 500) return null; if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
  try { const u = new URL(s); return u.protocol === "https:" && !u.port && !u.username && !u.password && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(u.hostname) && !/\.(local|localhost|internal|lan|home|arpa|test)$/i.test(u.hostname) ? u : null; } catch { return null; }
}
/** The same game with or without www, a final slash or tracking tags. */
export const same = (u: string) => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "")).toLowerCase(); } catch { return u; } };
