// POST /api/look { url }: reads a game's page and returns { url, name, about, image } so /add/ can fill itself in. image is a data: address or null.
import { json, read, type Ctx } from "../../server/db";
import { line, webAddress } from "../../server/added";

/** Fetches a public page, checking every address it is sent on to. Stops reading after `max` bytes. */
async function get(from: URL, accept: string, max: number, host: string) {
  let u: URL | null = from;
  for (let i = 0; i < 4 && u; i++) {
    if (u.hostname === host) return null;
    const r: Response = await fetch(u.href, { redirect: "manual", headers: { accept, "user-agent": "Mozilla/5.0 (compatible; LivgameArcade/1.0)" }, signal: AbortSignal.timeout(8000) });
    if (r.status >= 300 && r.status < 400) { const to = r.headers.get("location"); u = to ? webAddress(new URL(to, u).href) : null; continue; }
    if (!r.ok || !r.body) return null;
    const parts: Uint8Array[] = [], rd = r.body.getReader(); let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (n > max) { rd.cancel().catch(() => {}); if (accept.startsWith("image")) return null; break; } }
    const all = new Uint8Array(n); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
    return { url: u, type: (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(), body: all };
  }
  return null;
}
const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", hellip: "…", middot: "·" };
const plain = (s: string) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (a, e: string) => { if (e[0] !== "#") return named[e.toLowerCase()] ?? a; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : " "; });
function meta(html: string) {
  const m: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) { const at = (k: string) => { const r = new RegExp(`\\b${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag); return r ? r[1] ?? r[2] : ""; }, k = (at("property") || at("name")).toLowerCase(); if (k && !m[k]) m[k] = plain(at("content")); }
  return m;
}

export const onRequestPost = async ({ request }: Ctx) => {
  const b = await read(request); if (!b) return json({ error: "bad" }, 400); const u = webAddress(b.url), host = new URL(request.url).hostname; if (!u) return json({ error: "address" }, 400); if (u.hostname === host) return json({ error: "here" });
  try {
    const page = await get(u, "text/html,application/xhtml+xml", 600_000, host); if (!page || !/html/.test(page.type)) return json({ error: "unreachable" });
    const html = new TextDecoder().decode(page.body), m = meta(html), title = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
    let image: string | null = null; const src = m["og:image"] || m["og:image:url"] || m["twitter:image"];
    if (src) try {
      const at = webAddress(new URL(src, page.url).href), p = at && await get(at, "image/avif,image/webp,image/*", 6_000_000, host);
      if (p && /^image\/(png|jpeg|webp|gif|avif)$/.test(p.type)) { let s = ""; for (let i = 0; i < p.body.length; i += 32768) s += String.fromCharCode(...p.body.subarray(i, i + 32768)); image = `data:${p.type};base64,${btoa(s)}`; }
    } catch { /* no picture then */ }
    return json({ url: u.href, name: line(m["og:title"] || title, 60), about: line(m["og:description"] || m.description, 160), image });
  } catch { return json({ error: "unreachable" }); }
};
