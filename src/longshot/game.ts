import * as THREE from "three";
import { World, Particles, v3, clamp, rand, segBox, type V3, type Box } from "./kit";
import { Npc, type NpcDef } from "./npc";
import type { Zone } from "./human";
import { sound } from "./audio";
import { modelMesh } from "./models";

export interface Level {
  id: string; name: string; place: string; hook: string; story: string; intel: string[]; challenge: string; challengeHint?: string;
  perch: [number, number, number]; look: [number, number, number]; arc: [number, number]; loud?: boolean; wind: number; windGust?: number; zero: number; raiseTime?: number; shock?: number; sight?: number; guardAim?: number; ambience: "wind" | "city" | "sea" | "party"; mags: number;
  targetsLine?: string; build(g: Game): void; update?(g: Game, dt: number): void; won3(g: Game): boolean; tips?: string[]; parapet: number;
  models?: boolean;      // uses the Blender models, which are downloaded before the level starts
}
export interface Stats { shots: number; hits: number; heads: number; longest: number; kills: number; wounded: number; time: number; alarm: boolean; taken: number; envKills: number; falls: number; heardShots: number; best: number }
export const V0 = 620, G = 9.81, DRIFT = 0.5;                       // muzzle speed (m/s), gravity, sideways m/s² per m/s of wind
export const BASE_FOV = 46; const ZOOMS = [6, 9, 13, 18, 25];
export const fovFor = (z: number) => 2 * Math.atan(Math.tan(BASE_FOV * Math.PI / 360) / z) * 180 / Math.PI;

interface Bullet { p: V3; v: V3; from: V3; t: number; trail: V3[]; skip: Set<Npc>; hero: boolean; hits: number; done: boolean; dir: V3 }
interface Loose { m: THREE.Object3D; v: V3; w: V3; r: number; rest: number }

export class Game {
  w!: World; fx!: Particles; npcs: Npc[] = []; level!: Level; cam = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.08, 3000); eye = v3();
  yaw = 0; pitch = 0; scoped = false; zoomI = 1; zoomNow = 1; holding = false; breath = 1; winded = false; sway = v3(); swayT = Math.random() * 50; recoil = 0; duck = 0; ducking = false;
  mag = 5; reserve = 15; bolt = 0; zero = 150; range = 0; private rangeT = 0; wind = 0; bullets: Bullet[] = []; looseList: Loose[] = [];
  alarm = false; health = 100; hurtFlash = 0; stats!: Stats; phase: "idle" | "play" | "won" | "lost" = "idle"; endT = 0; failWhy = ""; time = 0; slow = 1; touch = false; heartT = 0;
  hero: { b: Bullet; n: Npc | null; stage: "fly" | "after"; t: number; at: V3; side: V3 } | null = null; masked = false;
  timers: { t: number; f: () => void }[] = []; vars: Record<string, number> = {};
  message: (text: string, kind?: string) => void = () => {}; onEnd: () => void = () => {}; bump: (kind: string) => void = () => {};
  private rifle = new THREE.Group(); private plainRifle = new THREE.Group(); private fineRifle: THREE.Group | null = null; private bulletMesh: THREE.Mesh; private trails: { l: THREE.Line; t: number }[] = []; private see = 0; private flash = 0; flashLight = new THREE.PointLight(0xffc27a, 0, 30);
  constructor(public r: THREE.WebGLRenderer, public lowPower: boolean) {
    this.bulletMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.02, 6, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd08a45, metalness: 0.95, roughness: 0.25, emissive: 0x3a1c08 })); this.bulletMesh.visible = false; this.makeRifle();
  }
  private makeRifle() {
    const m = (c: number, r = 0.55, k = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), add = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.rotation.x = rx; this.plainRifle.add(o); };
    const dark = m(0x30363b), stock = m(0x6b7558, 0.8), H = Math.PI / 2, cy = (a: number, b: number, l: number) => new THREE.CylinderGeometry(a, b, l, 20);
    add(new THREE.BoxGeometry(0.055, 0.075, 0.62), stock, 0, -0.03, -0.18); add(new THREE.BoxGeometry(0.045, 0.045, 0.4), dark, 0, 0.02, -0.12); add(cy(0.014, 0.017, 0.62), dark, 0, 0.025, -0.72, H); add(cy(0.026, 0.026, 0.24), dark, 0, 0.025, -1.1, H);
    add(cy(0.021, 0.021, 0.3), dark, 0, 0.1, -0.1, H); add(cy(0.036, 0.024, 0.12), dark, 0, 0.1, -0.3, -H); add(cy(0.026, 0.03, 0.08), dark, 0, 0.1, 0.08, H); add(cy(0.012, 0.012, 0.035), dark, 0, 0.132, -0.1); add(new THREE.BoxGeometry(0.03, 0.05, 0.05), dark, 0, 0.06, -0.17); add(new THREE.BoxGeometry(0.03, 0.05, 0.05), dark, 0, 0.06, -0.03); add(new THREE.BoxGeometry(0.04, 0.1, 0.09), dark, 0, -0.1, -0.16);
    this.rifle.position.set(0.19, -0.225, -0.36); this.rifle.rotation.y = 0.035; this.rifle.add(this.plainRifle); this.cam.add(this.rifle);
  }

  load(level: Level) {
    this.w?.dispose(); this.level = level; this.w = new World(this.lowPower); this.npcs = []; this.bullets = []; this.looseList = []; this.trails = []; this.timers = []; this.vars = {}; this.hero = null; this.slow = 1; this.masked = false;
    this.stats = { shots: 0, hits: 0, heads: 0, longest: 0, kills: 0, wounded: 0, time: 0, alarm: false, taken: 0, envKills: 0, falls: 0, heardShots: 0, best: 0 };
    this.alarm = false; this.health = 100; this.hurtFlash = 0; this.time = 0; this.phase = "idle"; this.endT = 0; this.failWhy = ""; this.mag = 5; this.reserve = level.mags * 5; this.bolt = 0; this.zero = level.zero; this.scoped = false; this.zoomI = 1; this.zoomNow = 1; this.breath = 1; this.winded = false; this.duck = 0; this.ducking = false; this.recoil = 0;
    if (level.models && !this.fineRifle) { const f = this.fineRifle = modelMesh("rifle"); f.rotation.y = Math.PI; f.position.set(0, 0, 0.02); f.traverse(o => { o.castShadow = false; }); this.rifle.add(f); }
    this.plainRifle.visible = !level.models; if (this.fineRifle) this.fineRifle.visible = !!level.models;
    level.build(this); const [x, y, z] = level.perch;
    this.w.box(x, y - 2.72, z - 1.25, 8, 2, 0.5, level.parapet, { solid: false }); this.w.box(x, y - 0.74, z - 1.25, 8, 0.09, 0.62, new THREE.Color(level.parapet).multiplyScalar(1.25).getHex(), { solid: false }); this.w.box(x, y - 2.4, z + 0.8, 8, 0.9, 5, level.parapet, { solid: false });
    this.w.finish(); this.fx = new Particles(this.w.scene); this.w.scene.add(this.cam, this.bulletMesh, this.flashLight); this.bulletMesh.visible = false; this.eye.set(x, y, z);
    const d = v3(...level.look).sub(this.eye); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); this.wind = level.wind; this.update(0.001); this.r.compile(this.w.scene, this.cam);
  }
  npc(d: NpcDef) { const n = new Npc(d, this); this.npcs.push(n); return n; }
  get targets() { return this.npcs.filter(n => n.def.role === "target"); }
  get left() { return this.targets.filter(n => !n.dead).length; }
  after(t: number, f: () => void) { this.timers.push({ t, f }); }
  floorAt(p: V3) { let y = this.w.groundY; for (const b of this.w.boxes) { if (b.dead || b.noBody) continue; const x = p.x - b.x, z = p.z - b.z, top = b.y + b.hy; if (Math.abs(x * b.c - z * b.s) < b.hx && Math.abs(x * b.s + z * b.c) < b.hz && top < p.y + 0.35 && top > y) y = top; } return y; }

  /* ---------- aiming ---------- */
  aim(dx: number, dy: number) { const k = 0.0021 * Math.tan(this.cam.fov * Math.PI / 360) / Math.tan(BASE_FOV * Math.PI / 360) * (this.scoped ? 1.25 : 1); const [ax, ay] = this.level.arc, d = v3(...this.level.look).sub(v3(...this.level.perch)), y0 = Math.atan2(-d.x, -d.z), p0 = Math.atan2(d.y, Math.hypot(d.x, d.z)); this.yaw = clamp(this.yaw - dx * k, y0 - ax, y0 + ax); this.pitch = clamp(this.pitch - dy * k, p0 - ay, p0 + ay); }
  get zoom() { return ZOOMS[this.zoomI]; }
  zoomBy(d: number) { if (!this.scoped) return; const i = clamp(this.zoomI + d, 0, ZOOMS.length - 1); if (i !== this.zoomI) { this.zoomI = i; sound.tick(); } }
  scope(on = !this.scoped) { if (this.ducking && on) return; if (this.scoped !== on) sound.click(); this.scoped = on; }
  setZero(d: number) { const z = clamp(this.zero + d, 50, 600); if (z !== this.zero) { this.zero = z; sound.tick(); } }
  setDuck(on: boolean) { this.ducking = on; if (on) this.scoped = false; }
  /** How far the wind pushes a shot sideways at distance d, in thousandths of the distance (what the reticle dots measure). */
  driftMil(d: number) { return DRIFT * this.wind * d / (2 * V0 * V0) * 1000; }
  forward(out = v3()) { return this.cam.getWorldDirection(out); }
  reload() { if (this.mag === 5 || this.reserve <= 0 || this.bolt > 0) return; this.bolt = 2.1; sound.reload(); const n = Math.min(5 - this.mag, this.reserve); this.reserve -= n; this.mag += n; }
  private launchDir() { const f = this.forward(), up = v3(0, 1, 0).applyQuaternion(this.cam.quaternion); return f.applyAxisAngle(v3().crossVectors(f, up).normalize(), 0.5 * Math.asin(clamp(G * this.zero / (V0 * V0), -1, 1))).normalize(); }

  fire() {
    if (this.phase !== "play" || this.hero || this.bolt > 0 || this.duck > 0.3) return; if (this.mag <= 0) { sound.dry(); this.reload(); return; }
    this.mag--; this.stats.shots++; const dir = this.launchDir(), from = this.cam.getWorldPosition(v3()), b: Bullet = { p: from.clone(), v: dir.clone().multiplyScalar(V0), from, t: 0, trail: [from.clone()], skip: new Set(), hero: false, hits: 0, done: false, dir };
    this.bullets.push(b); sound.shot(!!this.level.loud); this.after(0.28, () => sound.bolt()); this.bolt = 1.25; this.recoil = 1; this.flash = 1; this.bump("shot");
    if (this.level.loud) { if (!this.masked) { this.stats.heardShots++; for (const n of this.npcs) n.alert(this, 0.4 + n.h.pos.distanceTo(from) / 340 + rand(0, 0.5)); this.message("They heard that", "bad"); } }
    // The bullet camera is saved for the shot that ends the mission.
    const s = this.predict(b); if (s && this.left === 1 && s.n.def.role === "target" && s.lethal && s.d > 60) { b.hero = true; this.hero = { b, n: s.n, stage: "fly", t: 0, at: v3(), side: v3() }; this.scoped = false; }
    if (this.mag === 0 && this.reserve > 0) this.after(1.3, () => { this.bolt = 0; this.reload(); });
  }
  /** Flies the shot ahead of time, assuming everyone keeps moving as they are now. */
  private predict(b: Bullet) {
    const p = b.p.clone(), v = b.v.clone(), q = v3(), h = 1 / 240; let t = 0;
    for (let i = 0; i < 480; i++) {
      q.copy(p); v.y -= G * h; v.x += this.wind * DRIFT * h; p.addScaledVector(v, h); t += h; let best: { n: Npc; zone: Zone; t: number } | null = null;
      for (const n of this.npcs) { if (!n.active || n.hidden) continue; const a = q.clone().addScaledVector(n.vel, -t), c = p.clone().addScaledVector(n.vel, -t), k = n.h.hit(a, c); if (k && (!best || k.t < best.t)) best = { n, zone: k.zone, t: k.t }; }
      for (const k of this.w.boxes) { if (k.dead || k.glass) continue; const s = segBox(q, p, k); if (s && (!best || s.t < best.t)) return null; }
      if (best) return { ...best, d: p.distanceTo(b.from), lethal: (best.zone === "head" && !best.n.helmet) || (best.zone === "chest" && best.n.hp <= 78) }; if (p.y < this.w.groundY - 2) return null;
    }
    return null;
  }
  private fly(b: Bullet, dt: number) {
    let left = dt; const q = v3();
    while (left > 0 && !b.done) {
      const h = Math.min(left, 1 / 300); left -= h; b.t += h; q.copy(b.p); b.v.y -= G * h; b.v.x += this.wind * DRIFT * h; b.p.addScaledVector(b.v, h);
      for (let guard = 0; guard < 4 && !b.done; guard++) {
        let t = 2, box: Box | null = null, bn: V3 | null = null, man: { n: Npc; zone: Zone; i: number } | null = null; if (b.p.distanceTo(b.from) < 3) break;
        for (const k of this.w.boxes) { if (k.dead) continue; const s = segBox(q, b.p, k); if (s && s.t < t) { t = s.t; box = k; bn = v3(s.nx, s.ny, s.nz); man = null; } }
        for (const n of this.npcs) { if (n.escaped || n.hidden || b.skip.has(n)) continue; const k = n.h.hit(q, b.p); if (k && k.t < t) { t = k.t; man = { n, zone: k.zone, i: k.i }; box = null; } }
        const floor = this.w.water ?? this.w.groundY; if (b.p.y < floor) { const tt = (q.y - floor) / (q.y - b.p.y || 1); if (tt < t) { const at = q.clone().lerp(b.p, tt); this.impact(at, v3(0, 1, 0), this.w.water !== null ? "water" : "snow", b); b.done = true; break; } }
        if (t > 1) break; const at = q.clone().lerp(b.p, t);
        if (man) { this.strike(b, man.n, man.zone, man.i, at); b.skip.add(man.n); b.v.multiplyScalar(0.72); if (b.hits > 2) b.done = true; }
        else if (box) { const dir = b.v.clone().normalize(); box.onHit?.(at, dir); if (box.glass) { sound.hit("glass"); this.fx.emit(at, 34, 0xcfe9ff, { dir, speed: 3, spread: 1.6, size: 0.045, life: 1.4 }); this.near(at, 6); } else { this.impact(at, bn!, box.kind, b); b.done = true; } }
      }
      if (b.t > 2.4) b.done = true;
    }
    b.trail.push(b.p.clone());
  }
  private impact(at: V3, n: V3, kind: string, b: Bullet) {
    const c = { stone: 0xb9ae9c, metal: 0xffd27a, wood: 0x9a6b3c, snow: 0xf2f6fb, water: 0xd8eef7, glass: 0xffffff }[kind] ?? 0xbbbbbb; this.fx.emit(at, kind === "water" ? 30 : 14, c, { dir: n, speed: kind === "water" ? 5 : 3, spread: 0.8, size: 0.05, life: 0.8, grow: 0.09 }); sound.hit(kind); this.near(at, 7); b.p.copy(at); if (b.hits === 0) this.bump("miss");
  }
  private near(at: V3, r: number) { for (const n of this.npcs) if (n.upright && n.h.pos.distanceTo(at) < r && !this.w.blocked(n.h.pts[0], v3().copy(at).lerp(n.h.pts[0], 0.06))) n.alert(this, rand(0.3, 0.8)); }
  private strike(b: Bullet, n: Npc, zone: Zone, i: number, at: V3) {
    const dir = b.v.clone().normalize(), d = at.distanceTo(b.from), was = n.dead, r = n.hurt(this, zone, at, dir, i); b.hits++; if (b.hits === 1) this.stats.hits++;
    if (r === "helmet") { sound.hit("metal"); this.fx.emit(at, 12, 0xffe0a0, { dir: dir.clone().negate(), speed: 3, size: 0.02 }); this.message("Helmet! Hit him again", "warn"); this.bump("hit"); return; }
    sound.flesh(zone === "head"); this.fx.emit(at, zone === "head" ? 26 : 14, 0x8a1010, { dir, speed: zone === "head" ? 4.5 : 2.6, spread: 0.8, size: 0.022, life: 0.7, grow: 0.02 });
    if (this.hero && this.hero.b === b && this.hero.stage === "fly") { const h = this.hero; h.stage = "after"; h.t = 0; h.n = n; h.at.copy(at); h.side.copy(dir); }
    if (was) return; this.stats.longest = Math.max(this.stats.longest, d); const m = Math.round(d) + " m";
    if (n.def.role === "civ") { this.bump("bad"); this.lose("You shot a civilian."); return; }
    if (n.dead) { if (zone === "head") { this.stats.heads++; this.message(b.hits > 1 ? `COLLATERAL HEADSHOT · ${m}` : `HEADSHOT · ${m}`, "head"); this.bump("head"); } else { this.message(b.hits > 1 ? `COLLATERAL · ${m}` : `Killed · ${m}`, "good"); this.bump("kill"); } }
    else { this.stats.wounded++; this.bump("hit"); this.message({ chest: "Chest hit. He won't last long", gut: "Gut shot. He's crawling", leg: "Leg hit. He's down, not out", arm: "Arm hit. He can still run", head: "" }[zone], "warn"); }
  }

  /* ---------- consequences ---------- */
  onKill(n: Npc, cause: string) {
    if (n.def.role === "civ") { this.lose("A civilian died."); return; } this.stats.kills++; if (["explosion", "crushed"].includes(cause)) { this.stats.envKills++; this.message(cause === "crushed" ? "CRUSHED" : "BLOWN AWAY", "head"); } else if (cause === "bled out") this.message("He bled out", "good"); else if (cause === "the fall") { this.message("LONG WAY DOWN", "head"); }
  }
  onFall(n: Npc) { if (n.seenBody) return; n.seenBody = true; this.stats.falls++; if (n.cause !== "the fall") this.message("LONG WAY DOWN", "head"); }
  onSpotted(_n: Npc) { if (!this.alarm) this.bump("spotted"); }
  onEscape(n: Npc) { if (n.def.role === "target") this.lose("A target got away."); }
  raiseAlarm(n: Npc | null, why = "") { if (this.alarm || this.phase !== "play") return; this.alarm = true; this.stats.alarm = true; sound.alarm(); this.message(why || (n?.def.role === "civ" ? "Someone screamed. Alarm!" : "The alarm is up!"), "bad"); this.bump("alarm"); for (const k of this.npcs) k.alert(this, rand(0.2, 1.2)); }
  shootAtPlayer(from: V3, chance: number, dmg = 13) {
    this.fx.emit(from, 8, 0xffd070, { spread: 1.5, size: 0.07, life: 0.12, g: 0 }); const d = from.distanceTo(this.eye);
    this.after(d / 700, () => { if (this.phase !== "play") return; sound.whiz(); if (this.duck < 0.5 && Math.random() < chance) { this.health -= dmg; this.stats.taken++; this.hurtFlash = 1; sound.hurt(); this.bump("hurt"); if (this.health <= 0) this.lose("They got you first."); } else this.fx.emit(this.eye.clone().add(v3(rand(-1.5, 1.5), -0.4, -1.4)), 8, 0xb9ae9c, { spread: 1, size: 0.03, life: 0.6 }); });
  }
  explode(at: V3, power = 6.5) {
    sound.boom(); this.fx.emit(at, 60, 0xffa030, { spread: 7, size: 0.35, life: 0.55, g: -2, grow: 0.5 }); this.fx.emit(at, 50, 0x2b2623, { spread: 3.5, size: 0.4, life: 2.2, g: -2.5, grow: 1.4 }); this.flashLight.position.copy(at).y += 1; this.flashLight.intensity = 900;
    for (const n of this.npcs) if (n.h.pos.distanceTo(at) < power) n.blast(this, at, power, "explosion"); for (const n of this.npcs) if (n.h.pos.distanceTo(at) < 60) n.alert(this, rand(0.3, 0.9));
  }
  /** A drum that explodes when shot. */
  barrel(x: number, y: number, z: number, carrier?: ReturnType<World["mover"]>) {
    const m = new THREE.Group(); if (this.level.models) { const d = modelMesh("drum"); d.position.y = -0.45; m.add(d); }
    else { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 16), new THREE.MeshStandardMaterial({ color: 0xc22a1c, roughness: 0.5 })), s = new THREE.Mesh(new THREE.CylinderGeometry(0.306, 0.306, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0xf2c230 })); a.castShadow = true; m.add(a, s); }
    m.position.set(x, y + 0.45, z);
    const p = carrier?.group.position ?? v3(), b = this.w.collider(p.x + x, p.y + y, p.z + z, 0.56, 0.9, 0.56, { kind: "metal" }); if (carrier) { carrier.group.add(m); carrier.boxes.push({ b, ox: x, oy: y + 0.45, oz: z }); } else this.w.scene.add(m);
    b.onHit = () => { if (b.dead) return; b.dead = true; m.visible = false; const at = v3(b.x, b.y, b.z); this.explode(at); for (const o of this.w.boxes) if (!o.dead && o.kind === "metal" && o.onHit && o.hx < 0.3 && Math.hypot(o.x - at.x, o.y - at.y, o.z - at.z) < 4) this.after(rand(0.12, 0.3), () => o.onHit!(at, at)); };
  }
  loose(m: THREE.Mesh | null, v: V3, at: V3) { if (!m) return; m.matrixAutoUpdate = true; m.position.copy(at); m.matrix.decompose(v3(), m.quaternion, v3()); this.w.scene.add(m); this.looseList.push({ m, v, w: v3(rand(-7, 7), rand(-5, 5), rand(-7, 7)), r: 0.05, rest: 0 }); }
  lose(why: string) { if (this.phase !== "play") return; this.phase = "lost"; this.failWhy = why; this.endT = 0; this.scoped = this.scoped && !this.hero; }

  /* ---------- the frame ---------- */
  update(real: number) {
    const L = this.level; this.time += real; const hero = this.hero;
    if (hero) { hero.t += real; this.slow = hero.stage === "fly" ? (hero.n && hero.b.p.distanceTo(hero.n.h.pts[0]) < 14 ? 0.035 : 0.14) : hero.t < 1.9 ? 0.22 : 1; if ((hero.stage === "after" && hero.t > 3.6) || (hero.stage === "fly" && (hero.b.done || hero.t > 9))) this.hero = null; } else this.slow += (1 - this.slow) * Math.min(1, real * 6);
    const dt = real * this.slow; if (this.phase === "play") this.stats.time += dt;
    for (const x of [...this.timers]) if ((x.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(x), 1); x.f(); }
    this.wind = L.wind + Math.sin(this.time * 0.21) * (L.windGust ?? 0) + Math.sin(this.time * 0.077 + 2) * (L.windGust ?? 0) * 0.6;
    for (const m of this.w.movers) m.move(dt); for (const u of this.w.updaters) u(dt, this.time); L.update?.(this, dt); for (const n of this.npcs) { n.update(dt, this); n.h.draw(); }
    for (const b of this.bullets) this.fly(b, dt); for (const b of this.bullets) if (b.done) this.leaveTrail(b); this.bullets = this.bullets.filter(b => !b.done);
    this.trails = this.trails.filter(t => { t.t -= dt; (t.l.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.t * 0.5); if (t.t <= 0) { this.w.scene.remove(t.l); t.l.geometry.dispose(); return false; } return true; });
    for (const o of this.looseList) { if (o.rest > 0.5) continue; o.v.y -= G * dt; o.m.position.addScaledVector(o.v, dt); o.m.rotation.x += o.w.x * dt; o.m.rotation.z += o.w.z * dt; const f = this.w.water !== null && o.m.position.y < this.w.water ? -99 : this.floorAt(o.m.position) + o.r; if (o.m.position.y < f && f - o.m.position.y < 1.2) { o.m.position.y = f; if (Math.abs(o.v.y) < 0.9) o.rest = 1; o.v.y *= -0.32; o.v.x *= 0.5; o.v.z *= 0.5; o.w.multiplyScalar(0.45); } else if (o.m.position.y < -30) o.rest = 1; }
    this.fx?.update(dt); if ((this.see -= dt) <= 0) { this.see = 0.3; this.lookForBodies(); }
    this.flashLight.intensity *= Math.exp(-7 * dt); this.bolt = Math.max(0, this.bolt - dt); this.hurtFlash = Math.max(0, this.hurtFlash - real * 1.4);
    this.aimCamera(real);
    if (this.phase === "play") { if (this.left === 0) { this.phase = "won"; this.endT = 0; } } else if (this.phase !== "idle") { this.endT += real; if (this.endT > (this.phase === "won" ? 2.4 : 2) && !this.hero) { this.phase = "idle"; this.onEnd(); } }
  }
  private leaveTrail(b: Bullet) { const g = new THREE.BufferGeometry().setFromPoints(b.trail.slice(1).concat(b.p)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); l.frustumCulled = false; this.w.scene.add(l); this.trails.push({ l, t: 0.9 }); }
  private lookForBodies() {
    const bodies = this.npcs.filter(n => (n.dead || n.h.rag || n.cond === "crawl") && !n.escaped); if (!bodies.length) return; const c = v3();
    for (const b of bodies) { b.h.centre(c); c.y += 0.12; for (const n of this.npcs) if (n !== b && n.state === "calm" && n.sees(c, this, this.level.sight ?? 24)) n.alert(this, rand(0.35, 0.9)); }
  }
  private aimCamera(dt: number) {
    const c = this.cam, h = this.hero;
    if (h) {
      const b = h.b, d = b.v.clone().normalize(); c.near = 0.03; this.rifle.visible = false;
      if (h.stage === "fly") { this.bulletMesh.visible = true; this.bulletMesh.position.copy(b.p); this.bulletMesh.lookAt(b.p.clone().add(d)); this.bulletMesh.rotateZ(this.time * 26); c.fov = 46; const a = this.time * 0.35; c.position.copy(b.p).addScaledVector(d, -0.27).add(v3(Math.cos(a) * 0.055, 0.045 + Math.sin(a) * 0.015, 0)); c.up.set(0, 1, 0); c.lookAt(b.p.clone().addScaledVector(d, 3)); }
      else { this.bulletMesh.visible = false; const t = h.n!.h.centre(v3()), s = v3(-h.side.z, 0, h.side.x).normalize(), k = 1 + h.t * 0.09; c.fov = 42; c.position.copy(h.at).addScaledVector(h.side, -3.5 * k).addScaledVector(s, 1.9 * k).add(v3(0, 0.75, 0)); c.lookAt(t.lerp(h.at, clamp(1 - h.t * 0.6, 0, 1))); }
      c.updateProjectionMatrix(); return;
    }
    this.bulletMesh.visible = false; const z = this.scoped ? this.zoom : 1; this.zoomNow += (z - this.zoomNow) * (1 - Math.exp(-16 * dt)); if (Math.abs(z - this.zoomNow) < 0.01) this.zoomNow = z; c.fov = fovFor(this.zoomNow); c.near = this.zoomNow > 3 ? 7 : 0.06;
    this.duck += ((this.ducking ? 1 : 0) - this.duck) * (1 - Math.exp(-11 * dt));
    // breath and sway, in thousandths of the distance
    const hold = this.holding && this.scoped && !this.winded && this.breath > 0; if (hold) { this.breath -= dt / 5; if (this.breath <= 0) { this.winded = true; this.breath = 0; } if ((this.heartT -= dt) < 0) { this.heartT = 0.95; sound.heart(); } } else { this.breath = Math.min(1, this.breath + dt / 3.6); if (this.breath > 0.55) this.winded = false; }
    const amp = (this.scoped ? 1 : 0.6) * (hold ? 0.1 : this.winded ? 2.1 : 1) * (this.alarm ? 1.3 : 1) * (this.touch ? 0.6 : 1) * 0.00085; this.sway.z += (amp - this.sway.z) * (1 - Math.exp(-5 * dt)); this.swayT += dt * (this.winded ? 1.7 : 1); const s = this.swayT, A = this.sway.z;
    this.sway.x = (Math.sin(s * 0.83) + 0.45 * Math.sin(s * 1.91 + 1)) * A; this.sway.y = (Math.sin(s * 1.27 + 0.5) + 0.4 * Math.sin(s * 2.3)) * A; this.recoil *= Math.exp(-5.5 * dt); const rc = this.recoil * (this.scoped ? 0.011 : 0.028);
    c.position.set(this.eye.x, this.eye.y - this.duck * 0.95, this.eye.z); c.rotation.set(this.pitch + this.sway.y + rc, this.yaw + this.sway.x, 0, "YXZ"); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.rifle.visible = this.zoomNow < 1.6; this.rifle.position.set(0.19, -0.225 - this.duck * 0.12, -0.36 + this.recoil * 0.07); this.rifle.rotation.x = this.recoil * 0.05; this.flash *= Math.exp(-30 * dt);
    if ((this.rangeT -= dt) < 0) { this.rangeT = 0.15; this.range = this.measure(); }
  }
  private measure() {
    const a = this.cam.getWorldPosition(v3()), b = a.clone().addScaledVector(this.forward(), 1200); let t = 1; if (b.y < this.w.groundY) t = (a.y - this.w.groundY) / (a.y - b.y);
    for (const k of this.w.boxes) { if (k.dead || k.glass) continue; const s = segBox(a, b, k); if (s && s.t < t) t = s.t; } for (const n of this.npcs) if (!n.escaped && !n.hidden) { const k = n.h.hit(a, b); if (k && k.t < t) t = k.t; } return t >= 1 ? 0 : t * 1200;
  }
}
