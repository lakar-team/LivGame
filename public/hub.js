/* Shared by every page on the site (lobby and each game).
   1. On a game page: a "← All games" button and an Esc prompt to leave.
   2. On every page: an anonymous heartbeat so the site can count visitors and who is playing right now.
   The visitor id is a random string kept in this browser; no IP address or personal data is stored. */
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
  function ping() {
    try {
      fetch("/api/ping", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ vid: vid, game: game }) }).catch(function () {});
    } catch (e) {}
  }
  ping();
  setInterval(function () { if (!document.hidden) ping(); }, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) ping(); });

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
    ".lg-box button,.lg-box a{display:inline-block;margin:0 5px;padding:9px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:#262636;color:#fff;font:600 14px system-ui,sans-serif;text-decoration:none;cursor:pointer}" +
    ".lg-box a{background:#fff;color:#111;border-color:#fff}";
  document.head.appendChild(css);

  var back = document.createElement("a");
  back.className = "lg-back"; back.href = "/"; back.textContent = "\u2190 All games"; back.title = "Back to all games (Esc)";

  var ov = document.createElement("div");
  ov.className = "lg-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Leave this game?");
  ov.innerHTML = '<div class="lg-box"><p>Leave this game?</p><small></small><button type="button" data-stay>Keep playing</button><a href="/">All games</a></div>';
  ov.querySelector("small").textContent = data.note || "Your progress in it won\u2019t be saved.";
  function toggle(on) { ov.classList.toggle("on", on); if (on) ov.querySelector("a").focus(); }
  ov.addEventListener("click", function (e) { if (e.target === ov || e.target.hasAttribute("data-stay")) toggle(false); });
  window.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    e.preventDefault(); toggle(!ov.classList.contains("on"));
  }, true);

  function mount() { document.body.appendChild(back); document.body.appendChild(ov); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
