// /g/<number>-<name>/: a game someone added. The built pages for our own list are passed through untouched.
import { using, type Ctx } from "../../server/db";
import { EDIT, ours, pictureOf, type Edit } from "../../server/ours";
import { liveOne, picture, slugFor } from "../../server/added";
import { setMeta } from "../../server/meta";

export const onRequestGet = async ({ request, env, params, next }: Ctx) => {
  const db = env.DB, id = Number(/^(\d{1,9})-/.exec(String(params?.slug))?.[1]), url = new URL(request.url); if (!db) return next!();
  const own = ours.find(g => g.slug === String(params?.slug));
  if (own) {      // one of our own games: its page was made when building, and the owner may have changed what it says since
    const e = await using(db, () => db.prepare(`${EDIT} WHERE game = ?`).bind(own.id).first<Edit>()).catch(() => null), page = await next!(); if (!e || !page.ok) return page; if (e.off) return Response.redirect(url.origin + "/", 302);
    const html = await page.text(), was = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1] ?? "";
    return new Response(setMeta(html, { title: `Play ${e.name ?? own.name}`, text: `${e.about ?? own.about} Plays in your browser.`, url: `${url.origin}/g/${own.slug}/`, image: e.pic_at === null ? was : url.origin + pictureOf(e) }), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" } });
  }
  if (!id) return next!();
  const g = await using(db, () => liveOne(db, id)).catch(() => null); if (!g) return Response.redirect(url.origin + "/", 302);
  const path = `/g/${slugFor(g)}/`; if (url.pathname !== path) return Response.redirect(url.origin + path + url.search, 302);
  const page = await env.ASSETS!.fetch(new Request(url.origin + "/")), pic = await using(db, () => db.prepare("SELECT p.at FROM pics p WHERE p.id = ?").bind(id).first<{ at: number }>());
  return new Response(setMeta(await page.text(), { title: `Play ${g.name}`, text: `${g.about} Plays in your browser.`, url: url.origin + path, image: url.origin + (pic ? picture(id, pic.at) : "/og/arcade.jpg") }), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" } });
};
