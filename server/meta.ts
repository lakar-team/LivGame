// Fills in what a shared link shows. Used when building (vite.config.ts) and for games people added (functions/g/[slug].ts).
export interface Meta { title: string; text: string; url: string; image: string }
const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
export function setMeta(html: string, m: Meta) {
  const set = (from: RegExp, to: string) => { if (!from.test(html)) throw new Error(`index.html has no ${from}`); html = html.replace(from, () => to); };
  set(/<title>.*?<\/title>/, `<title>${attr(m.title)}</title>`);
  for (const [k, v] of [["og:title", m.title], ["og:description", m.text], ["og:url", m.url], ["og:image", m.image], ["og:image:alt", m.title]]) set(new RegExp(`<meta property="${k}" content="[^"]*"`), `<meta property="${k}" content="${attr(v)}"`);
  set(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${attr(m.text)}"`);
  return html;
}
