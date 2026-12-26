/* Shared by every page on the site (lobby and each game).
   1. On a game page: a "← All games" button and an Esc prompt to leave.
   2. On every page: an anonymous message now and then so the site can count visitors, plays and time played.
   3. The star rating used on the main page and in the "Leave this game?" box.
   The visitor id is a random string kept in this browser. The server never stores an IP address (see functions/api/ping.ts). */
(function () {
  var me = document.currentScript || {};
  var data = me.dataset || {};
  var game = data.game || "lobby";
  var isGame = game !== "lobby";

  /* ---------- counting ---------- */
  var vid = "";
  try { vid = localStorage.getItem("lg_vid") || ""; } catch (e) {}
  if (!/^[a-z0-9-]{16,64}$/.test(vid)) {
    vid = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Math.random()).slice(2) + String(Date.now());
    vid = vid.toLowerCase().replace(/[^a-z0-9-]/g, "").padEnd(16, "0").slice(0, 64);
    try { localStorage.setItem("lg_vid", vid); } catch (e) {}
  }
  // ?count=off keeps this browser out of the numbers (for the owner and their helpers), ?count=on brings it back.
  var off = false;
  try {
    var here = new URL(location.href), want = here.searchParams.get("count");
    if (want === "off") localStorage.setItem("lg_off", "1"); else if (want === "on") localStorage.removeItem("lg_off");
    off = localStorage.getItem("lg_off") === "1";
    if (want === "off" || want === "on") {
      here.searchParams.delete("count"); history.replaceState(history.state, "", here);      // so nobody shares it by accident
      var note = document.getElementById("toast"); if (note) { note.textContent = off ? "This browser is no longer counted" : "This browser is counted again"; note.classList.add("on"); setTimeout(function () { note.classList.remove("on"); }, 5000); }
    }
  } catch (e) {}
  function post(url, body) {
    var text = JSON.stringify(body);      // keepalive lets it finish while the page closes, but browsers refuse it for large messages
    return fetch(url, { method: "POST", keepalive: text.length < 30000, headers: { "content-type": "application/json" }, body: text });
  }
  // Games opened in this browser, so the main page can offer their stars.
  function played() { try { return JSON.parse(localStorage.getItem("lg_played") || "[]"); } catch (e) { return []; } }
  function remember(id) { try { var p = played(); if (p.indexOf(id) < 0) localStorage.setItem("lg_played", JSON.stringify(p.concat(id))); } catch (e) {} }
  function ping(kind, id, secs) {
    if (off) return Promise.resolve();
    if (location.protocol === "https:" && (navigator.webdriver || /bot|crawl|spider|headless|preview|lighthouse/i.test(navigator.userAgent))) return Promise.resolve();      // test browsers and search engines are not visitors
    if (kind === "start" && (id || isGame)) remember(id || game);
    var from = "";
    if (kind === "start") { try { from = new URLSearchParams(location.search).get("ref") || document.referrer || ""; } catch (e) {} }
    try { return post("/api/ping", { vid: vid, game: id || game, kind: kind, from: from.slice(0, 200), secs: secs }).catch(function () {}); } catch (e) { return Promise.resolve(); }
  }
  var started = ping("start");
  // Time on screen is added up here and sent every 5 minutes and on leaving, so switching tabs back and forth costs no messages.
  var BEAT = 300, since = document.hidden ? 0 : Date.now(), left = 0, owed = 0;      // BEAT is the same as in server/db.ts
  function tally() { var t = Date.now(); if (since) owed += Math.min(Math.max(t - since, 0) / 1000, BEAT + 30); since = document.hidden ? 0 : t; }
  function send(least) { tally(); if (owed >= least) { ping("beat", "", Math.round(owed)); owed = 0; } }
  setInterval(function () { if (!document.hidden) send(1); }, BEAT * 1000);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { left = Date.now(); send(10); return; }
    tally(); if (left && Date.now() - left >= 1800000) ping("back");      // half an hour away: a new visit (TRIP in server/db.ts)
  });

  /* ---------- ratings: one per browser and game, kept here too so the stars show what you gave ---------- */
  var mine = {};
  try { mine = JSON.parse(localStorage.getItem("lg_stars") || "{}") || {}; } catch (e) {}
  // Fills `box` with five stars for a game. done(result) gets { stars, votes } or { error }.
  function stars(box, id, name, done) {
    box.className = "lg-stars"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Rate " + name); box.textContent = "";
    function draw() { for (var i = 0; i < 5; i++) { var b = box.children[i]; b.classList.toggle("on", i < (mine[id] || 0)); b.setAttribute("aria-pressed", String(i + 1 === mine[id])); } }
    for (var n = 1; n <= 5; n++) (function (n) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = "\u2605"; b.setAttribute("aria-label", n + (n === 1 ? " star" : " stars")); box.appendChild(b);
      b.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation(); var was = mine[id] || 0, give = was === n ? 0 : n; mine[id] = give; draw();
        started.then(function () { return post("/api/rate", { vid: vid, game: id, stars: give }); }).then(function (r) { return r.json(); }).catch(function () { return { error: "offline" }; }).then(function (r) {
          if (!r || r.error) { mine[id] = was; draw(); } else { try { localStorage.setItem("lg_stars", JSON.stringify(mine)); } catch (e) {} }
          done(r || { error: "offline" }, give);
        });
      });
    })(n);
    draw();
  }
  window.LG = { vid: vid, post: post, opened: function (id) { return ping("start", id); }, played: played, stars: stars };
  var sc = document.createElement("style");
  sc.textContent = ".lg-stars{display:inline-flex}.lg-stars button{all:unset;box-sizing:border-box;cursor:pointer;width:26px;height:32px;text-align:center;font:20px/32px system-ui,sans-serif;color:#5d5d78}" +
    ".lg-stars button.on{color:#ffc94d}.lg-stars:hover button{color:#ffc94d}.lg-stars button:hover~button{color:#5d5d78}.lg-stars button:focus-visible{outline:2px solid #fff;border-radius:6px}";
  document.head.appendChild(sc);

  if (!isGame) return;

  /* ---------- back to the lobby ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".lg-back{position:fixed;left:14px;bottom:" + (parseInt(data.bottom, 10) || 14) + "px;z-index:2147483000;display:flex;align-items:center;gap:6px;" +
    "padding:8px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(10,10,20,.66);color:#fff;font:600 13px/1 system-ui,Segoe UI,sans-serif;" +
    "text-decoration:none;cursor:pointer;backdrop-filter:blur(6px);opacity:.75;transition:opacity .15s}" +
    ".lg-back:hover,.lg-back:focus-visible{opacity:1;outline:2px solid #fff}" +
    ".lg-ov{position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6);font:15px/1.4 system-ui,Segoe UI,sans-serif}" +
    ".lg-ov.on{display:flex}" +
    ".lg-box{background:#15151f;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:22px 24px;max-width:320px;text-align:center}" +
    ".lg-box p{margin:0 0 6px;font-weight:700;font-size:17px}.lg-box small{display:block;margin-bottom:16px;color:#b9b9c8}" +
    ".lg-rate{margin:0 0 16px;color:#b9b9c8;font-size:14px}.lg-rate[hidden]{display:none}.lg-rate span{display:block}" +
    ".lg-box>button,.lg-box a{display:inline-block;margin:0 5px;padding:9px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:#262636;color:#fff;font:600 14px system-ui,sans-serif;text-decoration:none;cursor:pointer}" +
    ".lg-box a{background:#fff;color:#111;border-color:#fff}";
  document.head.appendChild(css);

  var back = document.createElement("a");
  back.className = "lg-back"; back.href = "/"; back.textContent = "\u2190 All games"; back.title = "Back to all games (Esc)";

  var ov = document.createElement("div");
  ov.className = "lg-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Leave this game?");
  ov.innerHTML = '<div class="lg-box"><p>Leave this game?</p><small></small><div class="lg-rate" hidden><span>Rate it</span><div></div></div><button type="button" data-stay>Keep playing</button><a href="/">All games</a></div>';
  ov.querySelector("small").textContent = data.note || "Your progress in it won\u2019t be saved.";
  // Offer the stars only when ratings are switched on (the site has its database).
  fetch("/api/stats").then(function (r) { return r.json(); }).then(function (d) {
    if (!d || !d.games) return; var row = ov.querySelector(".lg-rate"), t = row.firstChild; row.hidden = false;
    stars(row.lastChild, game, "this game", function (r, give) { t.textContent = r.error ? "That didn\u2019t save. Try again" : give ? "Thanks!" : "Rate it"; });
  }).catch(function () {});
  function toggle(on) { ov.classList.toggle("on", on); if (on) ov.querySelector("a").focus(); }
  ov.addEventListener("click", function (e) { if (e.target === ov || e.target.hasAttribute("data-stay")) toggle(false); });
  window.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    e.preventDefault(); toggle(!ov.classList.contains("on"));
  }, true);

  function mount() { document.body.appendChild(back); document.body.appendChild(ov); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
