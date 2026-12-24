// Draws the 1200x630 pictures that show when a game, a category or the site is shared: public/og/*.jpg.
// Run it after adding or renaming a game, category or the site:  node tools/share-pictures.cjs   (needs Playwright)
// The art comes from src/lobby/art/<slug>.jpg, else the card picture. Without either, the name is drawn large.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), read = f => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const cats = read("src/lobby/cats.json"), found = read("src/lobby/found.json").filter(f => !f.off);
const data = (f, type) => `data:${type};base64,${fs.readFileSync(f).toString("base64")}`;
const pic = (...files) => { const f = files.map(x => path.join(root, x)).find(x => fs.existsSync(x)); return f && data(f, "image/jpeg"); };
const games = [
  ...["livgame", "demon-hunter", "longshot"].map(d => { const g = read(`src/games/${d}/game.json`); return { slug: g.slug, name: g.name, cats: g.cats, likes: 0, img: pic(`src/lobby/art/${g.slug}.jpg`, `src/games/${d}/${g.cover}`) }; }),
  ...found.map(f => { const slug = f.id.slice(2); return { slug, name: f.name, cats: f.cats, likes: f.likes, img: pic(`src/lobby/art/${slug}.jpg`, `src/lobby/thumbs/${f.id}.jpg`) }; }),
].sort((a, b) => b.likes - a.likes);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const css = `<style>
${[["latin", ""], ["vietnamese", "unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01B0,U+1EA0-1EF9;"]].map(([n, r]) => `@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;${r}src:url(${data(path.join(root, `src/lobby/fonts/archivo-${n}.woff2`), "font/woff2")})}`).join("\n")}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#ffd21a;color:#17181c;font-family:Archivo;display:flex;flex-direction:column;overflow:hidden}
.art{flex:1;min-height:0;display:grid;gap:6px;background:#ffd21a}.art img{width:100%;height:100%;object-fit:cover;display:block;min-height:0}
.bar{flex:none;height:140px;padding:0 44px;display:flex;align-items:center;gap:30px}
h1{flex:1;min-width:0;white-space:nowrap;font-weight:900;font-stretch:118%;letter-spacing:-.025em;line-height:1.05}
.by{flex:none;height:46px}.logo{height:104px;margin-right:auto}
.disc{flex:none;width:84px;height:84px;border-radius:50%;background:#17181c;display:grid;place-items:center}.disc::before{content:"";margin-left:8px;border:solid transparent;border-width:19px 0 19px 31px;border-left-color:#ffd21a}
.big{flex:1;display:flex;align-items:center;padding:0 44px;background:#17181c;color:#ffd21a;font-size:150px;font-weight:900;font-stretch:118%;letter-spacing:-.03em;line-height:.95}
.snow{position:relative;isolation:isolate;background:#c4161c;color:#fff}.snow i{position:absolute;z-index:-1;aspect-ratio:1;border-radius:50%;background:#fff}
</style>`;
const bar = (title, end) => `<div class="bar"><h1>${esc(title)}</h1>${end}</div>`;
const tiles = (list, max) => { const p = list.filter(g => g.img).slice(0, max), n = p.length >= 6 ? 6 : p.length >= 4 ? 4 : p.length, cols = n === 6 ? 3 : n === 4 ? 2 : n; return `<div class="art" style="grid:repeat(2,minmax(0,1fr))/${n === 3 ? "2fr 1fr" : `repeat(${cols},minmax(0,1fr))`}">${p.slice(0, n).map((g, i) => `<img src="${g.img}"${n < 4 && (i === 0 || n < 3) ? ' style="grid-row:span 2"' : ""}>`).join("")}</div>`; };
const DISC = `<span class="disc"></span>`, LOGO = data(path.join(root, "public/logo.svg"), "image/svg+xml"), BY = `<img class="by" src="${LOGO}">`;
const SNOW = Array.from({ length: 70 }, (_, i) => [(i * 61.8) % 98, (i * 37.3 + 7) % 95, i]).filter(([x, y]) => x > 82 || y < 32 || y > 64).map(([x, y, i]) => `<i style="left:${x}%;top:${y}%;width:${6 + i * 7 % 13}px;opacity:${.45 + i % 5 / 9}"></i>`).join("");      // clear of the lettering
const pages = [
  ["arcade", tiles(games, 6) + `<div class="bar"><img class="logo" src="${LOGO}">${DISC}</div>`],
  ...cats.map(c => { const list = games.filter(g => g.cats.includes(c.id)); return [`c-${c.slug}`, (list.length ? tiles(list, 6) : `<div class="big snow">${SNOW}${esc(c.name)}</div>`) + bar(c.title, BY)]; }),      // a season's games come and go, so its picture has none
  ...games.map(g => [g.slug, g.img ? `<div class="art"><img src="${g.img}"></div>` + bar(g.name, BY + DISC) : `<div class="big">${esc(g.name)}</div>` + bar("", BY + DISC)]),
];
(async () => {
  const b = await chromium.launch(), todo = [...pages];
  await Promise.all([0, 1, 2, 3].map(async () => {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
    for (let j; (j = todo.shift());) {
      await p.setContent(css + j[1]);
      await p.evaluate(async () => { await document.fonts.ready; const h = document.querySelector("h1"); for (let s = 68; h && s > 24; s -= 2) { h.style.fontSize = s + "px"; if (h.scrollWidth <= h.clientWidth) break; } const g = document.querySelector(".big"); for (let s = 150; g && s > 60; s -= 4) { g.style.fontSize = s + "px"; if (g.scrollWidth <= g.clientWidth) break; } await Promise.all([...document.images].map(i => i.decode())); });
      await p.screenshot({ path: path.join(root, `public/og/${j[0]}.jpg`), type: "jpeg", quality: 84 });
    }
  }));
  const i = await b.newPage({ viewport: { width: 180, height: 180 } });      // the phone home-screen icon; phones round the corners themselves
  await i.setContent(`<style>body{margin:0;background:#ffd21a}svg{display:block}</style>${fs.readFileSync(path.join(root, "public/icon.svg"), "utf8")}`); await i.screenshot({ path: path.join(root, "public/icon-180.png") });
  await b.close(); console.log(pages.length, "pictures in public/og");
})();
