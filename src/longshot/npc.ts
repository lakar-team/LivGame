import * as THREE from "three";
import { v3, clamp, rand, type V3, type Mover } from "./kit";
import { Human, HEAD, SHL, SHR, HPL, HPR, HAR, FTL, FTR, NP, type Look, type Item, type Pose, type Zone } from "./human";
import type { Game } from "./game";

export type XYZ = [number, number, number];
export interface Step { at?: XYZ; face?: number; do?: Pose; for?: number; item?: Item | null; edge?: boolean }
export interface NpcDef {
  role: "target" | "guard" | "civ"; name?: string; look: Look; item?: Item; at: XYZ; face?: number; steps?: Step[]; exit?: XYZ[]; stay?: boolean;
  carrier?: Mover; helmet?: boolean; speed?: number; armed?: boolean; blind?: boolean; walk?: Pose; brain?: (n: Npc, g: Game, dt: number) => boolean;
}
export type Cond = "ok" | "arm" | "leg" | "crawl";

const DMG: Record<Zone, number> = { head: 1000, chest: 78, gut: 52, arm: 24, leg: 34 };
const BLEED: Record<Zone, number> = { head: 0, chest: 9, gut: 2.6, arm: 0.35, leg: 0.8 };

export class Npc {
  h: Human; hp = 100; bleed = 0; dead = false; escaped = false; cond: Cond = "ok"; down = 0; state: "calm" | "alert" = "calm"; raise = 0; tagged = false; helmet: boolean; cause = "";
  private i = 0; private wait = 0; private walking = false; private path: XYZ[] | null = null; private react = -1; private inside = 0; private shock = 0; private fire = rand(1.5, 3.5); private local: V3; private dieY = 0; pose: Pose = "idle"; vel = v3(); hidden = false; armed: boolean; lastZone: Zone = "chest"; seenBody = false; wary = false;
  constructor(public def: NpcDef, g: Game) {
    this.h = new Human(def.look, g.w.scene, def.item); this.helmet = !!def.helmet; this.armed = def.armed ?? (def.item === "rifle" || def.item === "pistol"); this.local = v3(...def.at); this.h.yaw = def.face ?? 0;
    this.sync(); this.h.pos.copy(this.world()); this.begin(g);
  }
  private world(out = v3()) { out.copy(this.local); if (this.def.carrier) out.add(this.def.carrier.group.position); return out; }
  private sync() { this.world(this.h.pos); }
  get active() { return !this.dead && !this.escaped; }
  get upright() { return this.active && !this.h.rag; }
  place(at: XYZ, yaw = this.h.yaw) { this.local.set(...at); this.h.yaw = yaw; this.sync(); }
  private step(): Step { return this.def.steps?.[this.i % this.def.steps.length] ?? { do: "idle", for: 1e9 }; }
  private begin(_g: Game) {
    const s = this.step(); this.wait = s.for ?? 3; this.walking = !!s.at && Math.hypot(s.at[0] - this.local.x, s.at[1] - this.local.y, s.at[2] - this.local.z) > 0.15;
    if (s.item !== undefined && !this.walking) this.h.hold(s.item);
  }
  private toward(p: XYZ, speed: number, dt: number) {
    const dx = p[0] - this.local.x, dy = p[1] - this.local.y, dz = p[2] - this.local.z, L = Math.hypot(dx, dy, dz), m = Math.min(L, speed * dt);
    if (L > 1e-4) { this.local.x += dx / L * m; this.local.y += dy / L * m; this.local.z += dz / L * m; if (Math.hypot(dx, dz) > 0.02) this.turn(Math.atan2(dx, dz), dt, 9); this.vel.set(dx / L * speed, 0, dz / L * speed); }
    return L - m < 0.03;
  }
  private turn(yaw: number, dt: number, k = 6) { let d = (yaw - this.h.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.h.yaw += d * (1 - Math.exp(-k * dt)); }

  /** Something is wrong: a body, a scream, a bullet striking close by. */
  alert(g: Game, delay = rand(0.25, 0.7)) { if (!this.active || this.state === "alert" || this.react >= 0) return; this.react = delay; void g; }
  private onAlert(g: Game) {
    this.state = "alert"; this.raise = this.def.blind ? 0 : g.level.raiseTime ?? 3; this.h.ease = 9; this.shock = this.cond === "ok" ? (g.level.shock ?? 1.3) * rand(0.8, 1.2) : 0;
    if (this.def.role !== "guard" && this.def.exit && !this.def.stay) this.path = [...this.def.exit];
    g.onSpotted(this);
  }

  update(dt: number, g: Game) {
    const h = this.h; if (this.escaped) return;
    if (this.bleed > 0 && !this.dead) { this.hp -= this.bleed * dt; if (this.hp <= 0) this.die(g, "bled out"); }
    if (h.rag) {
      h.rag.update(dt, g.w); const y = Math.min(h.pts[HPL].y, h.pts[HEAD].y);
      if (!this.dead && (this.dieY - y > 5 || (g.w.water !== null && y < g.w.water))) this.die(g, "the fall");
      if (!this.dead) { this.down -= dt; if (this.down <= 0) { h.recover(g.floorAt(h.pts[HPL])); this.local.copy(h.pos); if (this.def.carrier) this.local.sub(this.def.carrier.group.position); if (this.cond === "arm") this.path = this.def.exit ? [...this.def.exit] : null; else this.path = this.path ?? (this.def.exit ? [...this.def.exit] : null); if (this.state === "calm") this.onAlert(g); } }
      if (this.dead && this.dieY - y > 8) g.onFall(this);
      return;
    }
    if (this.inside > 0) { if ((this.inside -= dt) <= 0 && !this.dead) this.comeOut(); return; }
    if (this.react >= 0 && (this.react -= dt) < 0) { this.react = -1; this.onAlert(g); }
    if (this.raise > 0 && this.state === "alert") { this.raise -= dt; if (this.raise <= 0) g.raiseAlarm(this); }
    this.vel.set(0, 0, 0); if (this.def.carrier) this.vel.x = this.def.carrier.vx;
    let p: Pose = "idle", sp = 0;
    if (this.def.brain && this.def.brain(this, g, dt)) p = this.pose;
    else if (this.state === "calm") {
      const s = this.step();
      if (this.path?.length) { sp = this.cond === "ok" ? 1.5 : 0.9; p = this.cond === "crawl" ? "crawl" : this.cond === "leg" ? "limp" : this.cond === "arm" ? "hurtarm" : "walk"; if (this.toward(this.path[0], sp, dt)) { this.path.shift(); if (!this.path.length) this.begin(g); } }
      else if (this.walking) { sp = this.def.speed ?? 1.25; p = this.def.walk ?? (h.itemKind === "case" ? "carry" : "walk"); if (this.toward(s.at!, sp, dt)) { this.walking = false; if (s.item !== undefined) h.hold(s.item); } }
      else { p = s.do ?? "idle"; if (s.face !== undefined) this.turn(s.face, dt); if ((this.wait -= dt) <= 0 && this.def.steps) { this.i++; this.begin(g); } }
    } else {
      const slow = this.cond === "crawl" ? 0.42 : this.cond === "leg" ? 1.0 : this.cond === "arm" ? 3 : 4.1;
      if (this.shock > 0) { this.shock -= dt; p = this.def.role === "civ" ? "cower" : "idle"; }
      else if (this.path && this.path.length) {
        sp = slow; p = this.cond === "crawl" ? "crawl" : this.cond === "leg" ? "limp" : this.cond === "arm" ? "hurtarm" : "run";
        if (this.toward(this.path[0], sp, dt)) { this.path.shift(); if (!this.path.length) { this.leave(g); return; } }
      } else if (this.cond === "crawl") { p = "crawl"; sp = 0.12; }
      else if (this.def.role === "guard" || (this.armed && this.cond !== "arm")) {
        this.turn(Math.atan2(g.eye.x - h.pos.x, g.eye.z - h.pos.z), dt, 5); p = this.armed ? "kneelaim" : "cower";
        if (this.armed && g.alarm && (this.fire -= dt) <= 0) { this.fire = rand(2.2, 4.6); g.shootAtPlayer(h.pts[HAR], g.level.guardAim ?? 0.28); }
      } else p = "cower";
    }
    this.pose = p; this.sync(); if (h.ease < 11) h.ease = Math.min(11, h.ease + dt * 4); h.animate(dt, p, sp);
  }
  /** Reached the way out. On most jobs that's a lost target; where the level has `regroup`, he hides indoors for that long and then goes back to his post. */
  private leave(g: Game) {
    this.h.group.visible = false; const wait = g.level.regroup; if (!wait || this.def.role !== "target") { this.escaped = true; g.onEscape(this); return; }
    this.hidden = true; this.raise = 0; this.inside = wait; g.message("He ran inside. Wait for him to come back out", "warn");
  }
  private comeOut() {
    this.hidden = false; this.h.group.visible = true; this.state = "calm"; this.wary = true; this.i = 0; this.path = [...this.def.exit!].reverse().slice(1).concat([this.def.steps?.[0].at ?? this.def.at]);
  }
  setPath(p: XYZ[] | null) { this.path = p; }

  /** A bullet arrives. Returns what happened, for the player's feedback. */
  hurt(g: Game, zone: Zone, point: V3, dir: V3, idx: number): string {
    this.lastZone = zone; const h = this.h;
    if (zone === "head" && this.helmet) { this.helmet = false; g.loose(h.take("hat"), dir.clone().multiplyScalar(3).add(v3(rand(-1, 1), 4, 0)), h.pts[HEAD]); h.hitReact(dir); this.alert(g, 0.35); return "helmet"; }
    if (this.dead) { h.rag?.kick(idx, dir, 2.2); return "body"; }
    this.hp -= DMG[zone]; this.bleed += BLEED[zone];
    const limp = () => { this.dieY = h.pts[HPL].y; const r = h.goLimp(this.vel); this.push(zone, dir, idx); return r; };
    if (this.hp <= 0) { limp(); this.die(g, zone === "head" ? "headshot" : zone); return "dead"; }
    if (h.itemKind) g.loose(h.take("item"), v3(rand(-1, 1), 1.5, rand(-1, 1)), h.pts[HAR]);
    if (zone === "arm") { this.armed = false; this.cond = this.cond === "ok" ? "arm" : this.cond; h.hitReact(dir); g.loose(h.take("item"), v3(rand(-1, 1), 2, 0), h.pts[HAR]); this.react = -1; this.onAlert(g); return "arm"; }
    this.cond = zone === "leg" && this.cond !== "leg" && this.cond !== "crawl" ? "leg" : "crawl"; this.armed = false; this.down = zone === "chest" ? 99 : zone === "gut" ? 2 : 1.3;
    limp(); if (this.state === "calm") { this.state = "alert"; this.raise = 0; if (this.def.role !== "guard") this.path = this.def.exit ? [...this.def.exit] : null; }
    return zone;
  }
  private push(zone: Zone, dir: V3, idx: number) {
    const r = this.h.rag!; for (let i = 0; i < NP; i++) r.kick(i, dir, i === FTL || i === FTR ? 0.1 : 0.75);
    r.kick(idx, dir, zone === "head" ? 4.2 : zone === "leg" ? 4 : 2.6); if (zone === "head") { r.kick(SHL, dir, 0.9); r.kick(SHR, dir, 0.6); }
    if (this.step().edge && !this.walking && this.state === "calm") { const f = v3(Math.sin(this.h.yaw), 0.3, Math.cos(this.h.yaw)); for (let i = 0; i < NP; i++) r.kick(i, f, i < 3 ? 5 : 4.3); }   // leaning over a rail: he goes over it
  }
  /** Blown up or crushed. */
  blast(g: Game, from: V3, power: number, cause: string) {
    if (this.escaped) return; const c = this.h.centre(v3()), d = c.clone().sub(from), L = d.length(); d.normalize(); d.y += 0.55; const k = clamp(1 - L / power, 0, 1); if (k <= 0) return;
    if (!this.h.rag) { this.dieY = this.h.pts[HPL].y; this.h.goLimp(this.vel); } for (let i = 0; i < NP; i++) this.h.rag!.kick(i, d, (4 + 9 * k) * rand(0.7, 1.3)); if (!this.dead) this.die(g, cause);
  }
  crush(g: Game, cause: string) { if (this.dead || this.escaped) return; this.dieY = this.h.pts[HPL].y; if (!this.h.rag) this.h.goLimp(this.vel); this.h.rag!.kick(HEAD, v3(0, -1, 0), 8); this.die(g, cause); }
  private die(g: Game, cause: string) {
    if (this.dead) return; this.dead = true; this.hp = 0; this.bleed = 0; this.raise = 0; this.cause = cause; if (!this.h.rag) { this.dieY = this.h.pts[HPL].y; this.h.goLimp(this.vel); }
    if (this.h.itemKind) g.loose(this.h.take("item"), v3(rand(-1, 1), 1, rand(-1, 1)), this.h.pts[HAR]);
    if (cause === "headshot" && this.h.hat && this.def.look.hat !== "hood") g.loose(this.h.take("hat"), v3(rand(-1, 1), 3.4, rand(-2, -1)), this.h.pts[HEAD]);
    g.onKill(this, cause);
  }
  /** Can this person see the point? */
  sees(p: V3, g: Game, range: number) {
    if (!this.upright || this.def.blind || this.hidden) return false; const e = this.h.pts[HEAD], dx = p.x - e.x, dz = p.z - e.z, L = Math.hypot(dx, dz); if (L > range || Math.abs(p.y - e.y) > 9) return false;
    if (L > 1.6 && (dx * Math.sin(this.h.yaw) + dz * Math.cos(this.h.yaw)) / L < 0.25) return false; return !g.w.blocked(e, p);
  }
}
export { THREE };
