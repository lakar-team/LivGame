import "./style.css";
import * as THREE from "three";
import { Game, V0, G, fovFor, BASE_FOV, type Level } from "./game";
import { LEVELS } from "./levels";
import { sound } from "./audio";
import { v3 } from "./kit";
import { HEAD } from "./human";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const touch = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch");
const lowPower = touch || (navigator.hardwareConcurrency ?? 8) <= 4;
const view = $<HTMLCanvasElement>("view"), lens = $<HTMLCanvasElement>("lens"), lc = lens.getContext("2d")!;
const pics = import.meta.glob("./thumbs/*.jpg", { eager: true, import: "default", query: "?url" }) as Record<string, string>;

/* ---------- saved progress ---------- */
type Save = { stars: Record<string, number>; muted?: boolean };       // stars: bitmask 1 done, 2 no alarm, 4 challenge
const KEY = "longshot_v1"; let save: Save = { stars: {} };
try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s && typeof s.stars === "object" && s.stars) save = s; } catch { /* start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window */ } };
sound.muted = !!save.muted;
const count = (m = 0) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1), starsHtml = (m = 0) => `<div class="stars" role="img" aria-label="${count(m)} of 3 stars">${"★".repeat(count(m))}<s>${"★".repeat(3 - count(m))}</s></div>`;

$("ui").innerHTML = `
<div id="hud" hidden>
  <div id="marks"></div>
  <div class="tl"><b id="left"></b><span id="leftW"></span><p id="clue"></p></div>
  <div class="special" id="special" hidden></div>
  <div class="tr"><span>Wind <span id="wind"></span> <i id="windA">→</i></span><span id="zeroT"></span><div class="bar hp" id="hpB" hidden><i id="hp"></i></div><div class="bar" id="brB" hidden><i id="br"></i></div></div>
  <div class="br"><b id="mag"></b> <small id="res"></small><p id="bolt"></p></div>
  <div id="msg" role="status"></div><div id="tip" hidden></div><div id="skip" hidden>${touch ? "Tap" : "Click"} to skip</div>
</div><div id="hurt"></div>
<div id="touch" hidden><button class="fire" data-a="fire">FIRE</button><button class="sc" data-a="scope">SCOPE</button><button class="hold" data-a="hold">HOLD<br>BREATH</button><button class="dk" data-a="duck">DUCK</button><button class="zm" data-a="z-" aria-label="Zoom out">−</button><button class="zp" data-a="z+" aria-label="Zoom in">+</button><button class="z1" data-a="d-">ZERO<br>−</button><button class="z2" data-a="d+">ZERO<br>+</button><button class="ps" data-a="pause" aria-label="Pause">II</button></div>
<div id="screen" class="screen"></div>`;
const hud = $("hud"), screen = $("screen"), msg = $("msg");

/* ---------- renderer ---------- */
const r = new THREE.WebGLRenderer({ canvas: view, antialias: !lowPower || devicePixelRatio < 2, powerPreference: "high-performance" });
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
let ratio = Math.min(devicePixelRatio, lowPower ? 1.5 : 2);
const game = new Game(r, lowPower); game.touch = touch;
const resize = () => { r.setPixelRatio(ratio); r.setSize(innerWidth, innerHeight, false); game.cam.aspect = innerWidth / innerHeight; game.cam.updateProjectionMatrix(); const d = Math.min(devicePixelRatio, 2); lens.width = innerWidth * d; lens.height = innerHeight * d; lc.setTransform(d, 0, 0, d, 0, 0); };
addEventListener("resize", resize); resize();

/* ---------- screens ---------- */
type Mode = "menu" | "brief" | "play" | "pause" | "end"; let mode: Mode = "menu", cur = 0, tipI = 0, tipT = 0;
const show = (html: string, over = false) => { screen.innerHTML = html; screen.hidden = false; screen.classList.toggle("over", over); screen.scrollTop = 0; hud.hidden = true; $("touch").hidden = true; lc.clearRect(0, 0, innerWidth, innerHeight); };
const open = (i: number) => i === 0 || !!(save.stars[LEVELS[i - 1].id] & 1);
function menu() {
  mode = "menu"; unlock(); sound.ambience(null); const tot = LEVELS.reduce((a, l) => a + count(save.stars[l.id]), 0);
  show(`<div class="wrap"><h1>Longshot</h1><p class="lead">Six jobs. Find the right person, steady your breath, make it count. ${tot ? `You have ${tot} of ${LEVELS.length * 3} stars.` : ""}</p><div class="jobs">${LEVELS.map((l, i) => `<button class="job" data-i="${i}" ${open(i) ? "" : "disabled"}><div class="pic" style="background-image:url(${pics[`./thumbs/${l.id}.jpg`] ?? ""})"></div><div class="t"><h2>${i + 1}. ${l.name}</h2><p>${open(i) ? l.hook : `Finish "${LEVELS[i - 1].name}" to unlock`}</p>${starsHtml(save.stars[l.id])}</div></button>`).join("")}</div><div class="row"><button class="alt" data-act="mute">${sound.muted ? "Turn sound on" : "Turn sound off"}</button></div></div>`);
}
function brief(i: number) {
  mode = "brief"; cur = i; const l = LEVELS[i], m = save.stars[l.id] ?? 0;
  show(`<div class="card"><div class="sub">${l.place}</div><h2>${l.name}</h2><p>${l.story}</p><h3>What we know</h3><ul>${l.intel.map(x => `<li>${x}</li>`).join("")}</ul><h3>Stars</h3><ul class="goals">${goals(l, m)}</ul><div class="row"><button class="go" data-act="start">Take the job</button><button class="alt" data-act="menu">All jobs</button></div><p class="keys">${touch ? "Drag to aim. Hold HOLD BREATH with one thumb while you press FIRE with the other. Playing sideways gives you more room." : "Mouse to aim, click to fire, right-click for the scope, scroll to zoom. Shift holds your breath, Q and E set the zero, F marks a person, R reloads, Space ducks."}</p></div>`);
}
const goals = (l: Level, m: number) => [["Finish the job", 1], ["Never raise the alarm", 2], [l.challenge, 4]].map(([t, b]) => `<li class="${m & (b as number) ? "y" : ""}">${t}</li>`).join("");
function start() {
  sound.unlock(); show(`<div class="card"><h2>Getting into position…</h2></div>`);
  setTimeout(() => { game.load(LEVELS[cur]); tipI = 0; tipT = 0; $("marks").innerHTML = ""; marks.clear(); game.phase = "play"; sound.ambience(LEVELS[cur].ambience); resume(); }, 40);
}
function resume() { mode = "play"; screen.hidden = true; hud.hidden = false; $("touch").hidden = !touch; msg.className = ""; lock(); view.focus?.(); }
function pause() { if (mode !== "play") return; mode = "pause"; game.holding = false; game.ducking = false; unlock(); const l = LEVELS[cur]; show(`<div class="card"><h2>Paused</h2><ul>${l.intel.map(x => `<li>${x}</li>`).join("")}</ul><p>${l.challenge}${l.challengeHint ? `. ${l.challengeHint}.` : ""}</p><div class="row"><button class="go" data-act="resume">Keep going</button><button class="alt" data-act="start">Restart</button><button class="alt" data-act="menu">All jobs</button><button class="alt" data-act="mute">${sound.muted ? "Turn sound on" : "Turn sound off"}</button></div></div>`, true); }
game.onEnd = () => {
  mode = "end"; unlock(); const l = LEVELS[cur], s = game.stats, won = !game.failWhy; sound.ambience(null); let m = 0;
  if (won) { m = 1 | (s.alarm ? 0 : 2) | (l.won3(game) ? 4 : 0); save.stars[l.id] = (save.stars[l.id] ?? 0) | m; store(); sound.win(); } else sound.lose();
  const t = Math.round(s.time), next = won && cur < LEVELS.length - 1;
  show(`<div class="card"><div class="sub">${l.name}</div><h2>${won ? "Job done" : "Job failed"}</h2>${won ? starsHtml(m) : `<p>${game.failWhy}</p>`}${won ? `<ul class="goals" style="margin-top:14px">${goals(l, m)}</ul>` : ""}<table><tr><td>Shots</td><td>${s.shots}</td></tr><tr><td>Accuracy</td><td>${s.shots ? Math.round(s.hits / s.shots * 100) : 0}%</td></tr><tr><td>Headshots</td><td>${s.heads}</td></tr><tr><td>Longest hit</td><td>${Math.round(s.longest)} m</td></tr><tr><td>Time</td><td>${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}</td></tr></table><div class="row">${next ? `<button class="go" data-act="next">Next job</button>` : ""}<button class="${next ? "alt" : "go"}" data-act="start">${won ? "Play it again" : "Try again"}</button><button class="alt" data-act="menu">All jobs</button></div></div>`, true);
};
screen.addEventListener("click", e => {
  const b = (e.target as HTMLElement).closest("button"); if (!b) return; sound.unlock(); sound.click();
  if (b.dataset.i) return brief(+b.dataset.i);
  switch (b.dataset.act) { case "menu": menu(); break; case "start": start(); break; case "resume": resume(); break; case "next": brief(cur + 1); break; case "mute": sound.mute(!sound.muted); save.muted = sound.muted; store(); b.textContent = sound.muted ? "Turn sound on" : "Turn sound off"; }
});

/* ---------- input ---------- */
let locked = false, lockFails = 0;   // after three refusals, aim with the free cursor instead
const lock = () => { if (touch || !view.requestPointerLock) return; try { const p = view.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => { lockFails++; }); } catch { lockFails++; } };
const unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
document.addEventListener("pointerlockchange", () => { const was = locked; locked = document.pointerLockElement === view; if (was && !locked && mode === "play") pause(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }); addEventListener("blur", () => { game.holding = false; game.ducking = false; if (!touch) pause(); });
const skipHero = () => { if (game.hero && game.hero.t > 0.4) { game.hero.b.hero = false; game.hero = null; game.slow = 1; return true; } return !!game.hero; };
addEventListener("mousemove", e => { if (mode === "play" && !touch && (locked || lockFails >= 3)) game.aim(e.movementX, e.movementY); });
view.addEventListener("mousedown", e => { if (mode !== "play" || touch) return; sound.unlock(); if (skipHero()) return; if (!locked && lockFails < 3) { lock(); return; } if (e.button === 0) game.fire(); if (e.button === 2) game.scope(); if (e.button === 1) { e.preventDefault(); tag(); } });
addEventListener("contextmenu", e => e.preventDefault());
addEventListener("wheel", e => { if (mode !== "play") return; if (!game.scoped) { if (e.deltaY < 0) game.scope(true); return; } if (e.deltaY > 0 && game.zoomI === 0) { game.scope(false); return; } game.zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: true });
addEventListener("keydown", e => { if (mode !== "play" || e.metaKey || e.ctrlKey && e.code !== "ControlLeft") return; switch (e.code) { case "ShiftLeft": case "ShiftRight": game.holding = true; break; case "Space": case "KeyC": e.preventDefault(); game.setDuck(true); break; case "KeyR": game.reload(); break; case "KeyQ": game.setZero(-50); break; case "KeyE": game.setZero(50); break; case "KeyF": if (!e.repeat) tag(); break; case "KeyP": pause(); break; } });
addEventListener("keyup", e => { if (e.code.startsWith("Shift")) game.holding = false; if (e.code === "Space" || e.code === "KeyC") game.setDuck(false); });
let tp: { id: number; x: number; y: number } | null = null;
view.addEventListener("pointerdown", e => { if (!touch || mode !== "play") return; sound.unlock(); if (skipHero()) return; if (!tp) { tp = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { view.setPointerCapture(e.pointerId); } catch { /* fine */ } } });
view.addEventListener("pointermove", e => { if (!tp || e.pointerId !== tp.id || mode !== "play") return; game.aim((e.clientX - tp.x) * 1.7, (e.clientY - tp.y) * 1.7); tp.x = e.clientX; tp.y = e.clientY; });
for (const n of ["pointerup", "pointercancel"] as const) view.addEventListener(n, e => { if (tp?.id === e.pointerId) tp = null; });
for (const b of document.querySelectorAll<HTMLButtonElement>("#touch button")) {
  const a = b.dataset.a!; b.addEventListener("pointerdown", e => { e.preventDefault(); sound.unlock(); if (mode !== "play") return; if (skipHero()) return; switch (a) { case "fire": game.fire(); break; case "scope": game.scope(); break; case "hold": game.holding = true; b.classList.add("on"); break; case "duck": game.setDuck(true); break; case "z-": game.zoomBy(-1); break; case "z+": if (!game.scoped) game.scope(true); else game.zoomBy(1); break; case "d-": game.setZero(-50); break; case "d+": game.setZero(50); break; case "pause": pause(); } });
  for (const n of ["pointerup", "pointercancel", "pointerleave"] as const) b.addEventListener(n, () => { if (a === "hold") { game.holding = false; b.classList.remove("on"); } if (a === "duck") game.setDuck(false); });
}

/* ---------- marking people ---------- */
const marks = new Map<unknown, HTMLElement>();
function tag() { const f = game.forward(), e = game.cam.position, d = v3(); let best = null, bc = Math.cos(0.035 / Math.max(1, game.zoomNow * 0.45)); for (const n of game.npcs) { if (!n.active || n.hidden) continue; d.copy(n.h.centre(v3())).sub(e).normalize(); const c = d.dot(f); if (c > bc) { bc = c; best = n; } } if (best) { best.tagged = !best.tagged; sound.tick(); } }

/* ---------- HUD ---------- */
game.message = (t, k = "") => { msg.textContent = t; msg.className = ""; void msg.offsetWidth; msg.className = "show " + k; };
let hitMark = 0, hitHead = false; game.bump = k => { if (k === "hit" || k === "kill" || k === "head") { hitMark = 0.35; hitHead = k === "head"; } if (k === "shot" && navigator.vibrate && touch) navigator.vibrate(30); };
const text = (id: string, s: string) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
function drawHud(dt: number) {
  const g = game, L = g.level, W = innerWidth, H = innerHeight, hero = !!g.hero; hud.classList.toggle("hero", hero);
  for (const c of ["tl", "tr", "br"]) (hud.querySelector("." + c) as HTMLElement).hidden = hero; $("skip").hidden = !hero; $("touch").hidden = !touch || hero;
  text("left", String(g.left)); text("leftW", g.left === 1 ? "target left" : "targets left"); text("clue", L.targetsLine ?? L.intel[0]);
  text("wind", Math.abs(g.wind) < 0.15 ? "calm" : Math.abs(g.wind).toFixed(1) + " m/s"); $("windA").style.cssText = Math.abs(g.wind) < 0.15 ? "display:none" : `transform:scaleX(${g.wind < 0 ? -1 : 1})`; text("zeroT", `Zero ${g.zero} m`);
  $("hpB").hidden = g.health >= 100; $("hp").style.width = Math.max(0, g.health) + "%"; $("brB").hidden = !g.scoped; $("br").style.width = g.breath * 100 + "%"; $("br").style.background = g.winded ? "var(--bad)" : "var(--ink)";
  text("mag", String(g.mag)); text("res", "/ " + g.reserve); text("bolt", g.mag === 0 && g.reserve === 0 ? "Out of ammo" : g.bolt > 0 ? "Cycling" : ""); $("hurt").style.opacity = String(g.hurtFlash * 0.9);
  const sp = $("special"); let s = "", c = ""; if (g.alarm) { s = "Alarm raised"; c = "bad"; }
  if (L.id === "bell" && !g.alarm) { const b = g.vars.bell; if (b < 0) { s = `Bell ringing: fire! ${Math.ceil(10 + b)}`; c = "on"; } else s = `Next bell in ${Math.ceil(b)}`; } if (L.id === "windows" && !g.alarm) s = `Radio check in ${Math.ceil(g.vars.radio)}`; if (L.id === "train") s = `Tunnel in ${Math.max(0, Math.ceil((150 - g.w.movers[0].group.position.x) / 5.6))} s`; if (L.id === "glint" && (g.vars.aimed ?? 0) > 0) { s = g.vars.aimed > 0.6 ? "DUCK!" : "Someone is aiming at you"; c = g.vars.aimed > 0.6 ? "bad" : ""; }
  sp.hidden = !s || hero; if (sp.textContent !== s) sp.textContent = s; sp.className = "special " + c;
  // hints for the first mission
  const tip = $("tip"), T = L.tips ?? [], free = !touch && !locked && lockFails < 3 && !manual; if (T[tipI]) { tipT += dt; if (tipT > 14 || (tipI === 0 && g.scoped) || (tipI === 1 && g.stats.shots > 0)) { tipI++; tipT = 0; } }
  const hint = free ? "Click to take aim" : touch || hero || g.alarm ? "" : T[tipI] ?? ""; tip.hidden = !hint; if (hint && tip.textContent !== hint) tip.textContent = hint;
  // marks
  const p = v3(); for (const n of g.npcs) { const on = !hero && !n.dead && !n.escaped && !n.hidden && (n.tagged || (n.state === "alert" && n.raise > 0)); let m = marks.get(n); if (!on) { if (m) m.hidden = true; continue; } if (!m) { m = document.createElement("div"); $("marks").append(m); marks.set(n, m); } p.copy(n.h.pts[HEAD]); p.y += 0.28; p.project(g.cam); const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H, inside = !g.scoped || Math.hypot(x - W / 2, y - H / 2) < Math.min(W, H) * 0.46; m.hidden = p.z > 1 || !inside; m.className = "mark" + (n.state === "alert" && n.raise > 0 ? " alert" : ""); m.style.transform = `translate(${x}px,${y}px)`; }
  drawLens(W, H); hitMark -= dt;
}
function drawLens(W: number, H: number) {
  const g = game, c = lc, x = W / 2, y = H / 2; c.clearRect(0, 0, W, H); if (g.hero || mode !== "play") return; const R = Math.min(W, H) * 0.47;
  if (g.scoped && g.zoomNow > 2) {
    c.fillStyle = "#050607"; c.beginPath(); c.rect(0, 0, W, H); c.moveTo(x + R, y); c.arc(x, y, R, 0, Math.PI * 2); c.fill("evenodd"); const v = c.createRadialGradient(x, y, R * 0.78, x, y, R); v.addColorStop(0, "#0000"); v.addColorStop(1, "#000c"); c.fillStyle = v; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.strokeStyle = "#1c2023"; c.lineWidth = 6; c.stroke();
    const mil = H / 2 / Math.tan(g.cam.fov * Math.PI / 360) / 1000, step = mil > 18 ? 1 : mil > 9 ? 2 : 5; c.strokeStyle = "#0a0a0acc"; c.fillStyle = "#0a0a0acc"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - R, y); c.lineTo(x - 5, y); c.moveTo(x + 5, y); c.lineTo(x + R, y); c.moveTo(x, y - R); c.lineTo(x, y - 5); c.moveTo(x, y + 5); c.lineTo(x, y + R); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(x - R, y); c.lineTo(x - R * 0.72, y); c.moveTo(x + R * 0.72, y); c.lineTo(x + R, y); c.moveTo(x, y + R * 0.72); c.lineTo(x, y + R); c.stroke();
    for (let i = step; i * mil < R * 0.7; i += step) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.arc(x + a * i * mil, y + b * i * mil, 2.1, 0, 7); c.fill(); } c.fillStyle = "#ff3b22"; c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill();
    const lab = (s: string, X: number, Y: number, col = "#fff") => { c.font = "600 15px system-ui"; c.textAlign = "left"; c.lineWidth = 3; c.strokeStyle = "#000b"; c.strokeText(s, X, Y); c.fillStyle = col; c.fillText(s, X, Y); }; const off = g.range && Math.abs(g.range - g.zero) > 30; lab(g.range ? `${Math.round(g.range)} m` : "– m", x + R * 0.2, y + R * 0.3, off ? "#ffd56b" : "#fff"); lab(`${g.zoom}×`, x + R * 0.2, y + R * 0.3 + 20);
  } else { c.fillStyle = "#fffc"; c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fill(); c.strokeStyle = "#0008"; c.stroke(); }
  if (hitMark > 0) { c.strokeStyle = hitHead ? "#ff7a2f" : "#fff"; c.lineWidth = 3; c.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(x + a * 9, y + b * 9); c.lineTo(x + a * 20, y + b * 20); } c.stroke(); }
}

/* ---------- loop ---------- */
let last = performance.now(), slowT = 0, manual = false;
function frame(now: number) { requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (manual) return; if (mode === "play") { const dt = Math.min(raw, 0.05); slowT = raw > 0.03 && raw < 0.3 ? slowT + raw : Math.max(0, slowT - raw * 2); if (slowT > 2.5 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.3); slowT = 0; resize(); } tick(dt); } }
function tick(dt: number) { game.update(dt); if (mode === "play") drawHud(dt); r.render(game.w.scene, game.cam); }
requestAnimationFrame(frame); menu();

// Test hook: lets the automated checks step time and fire exact shots.
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).LS = { game, LEVELS, save, THREE, v3, V0, G, fovFor, BASE_FOV, start: (i: number) => { cur = i; start(); }, manual: (b: boolean) => { manual = b; }, tick, get mode() { return mode; }, menu, drawHud };
