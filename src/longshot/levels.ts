import * as THREE from "three";
import { Stock, modelMesh } from "./models";
import { v3, rand, seeded, clamp, type Mover } from "./kit";
import type { Game, Level } from "./game";
import type { Look, Pose, Item } from "./human";
import type { Npc, Step, XYZ } from "./npc";
import { sound } from "./audio";

const PI = Math.PI;
const SKIN = [0xf1c7a3, 0xe0ac86, 0xc98d63, 0x9c6642, 0x6f4529], HAIR = [0x1c1512, 0x3b2618, 0x6b4423, 0xb98a4a, 0x8a8a8a, 0x7a2e18];
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];

/* ================= 1. Cold Open: harbour at dawn ================= */
const coldOpen: Level = {
  id: "harbour", name: "Cold Open", place: "Harbour, 05:40", hook: "One man, one case.",
  story: "A smuggler is walking the quay before the port wakes up. He won't be alone, so be sure it's him.",
  intel: ["Red beanie, black coat", "Carries a steel case", "Dock workers wear hi-vis. One of them owns a red beanie too"],
  challenge: "Dead weight: drop the crane's load on him", challengeHint: "Shoot the hook",
  targetsLine: "Red beanie, black coat, steel case", perch: [0, 24, 0], look: [2, 4, -138], arc: [0.42, 0.24], wind: 1.8, windGust: 0.8, ambience: "sea", mags: 3, models: ["harbour", "town"], parapet: 0x6d6a66,
  tips: ["Right-click (or SCOPE) to look through the scope. Scroll to zoom.", "Hold Shift to steady your breath, then click to fire.", "Bullets fall. Tip of the red chevron: 100 m. The lines below it are 200, 300, 400 m and so on. Put the line for his distance on him; the green arrow marks it.", "The gauge at the top is the wind. Hold your breath and an orange mark shows where the bullet will land.", "Head: dead at once. Body: wounded, and wounded men run, crawl and shout."],
  won3: g => g.stats.envKills > 0,
  build(g) {
    const w = g.w, r = seeded(11);
    w.sky(0x4a78b8, 0xf8c79c, 0x7c8fa6, { sun: v3(-0.65, 0.16, -1), sunColor: 0xffd2a0, sunSize: 0.0006 }); w.skyLight(g.r, 0.75);
    w.light({ sun: 0xffcf9e, sunI: 3.4, from: v3(-0.75, 0.62, 0.55), at: v3(0, 0, -146), sky: 0xc4d6f4, ground: 0x7a6a5e, hemiI: 0.7, range: 62, fog: [0xecc4a4, 210, 980] });
    w.calmSea(0.2, 0x2f6a80, -200); const S = new Stock();
    w.concrete(0, -3, -152, 460, 5, 46, 0xb4aea4); w.box(0, -3, -240, 900, 5, 130, 0x767b6c); w.box(0, 2, -129.4, 460, 0.25, 0.8, 0xe0b02c, { solid: false }); w.box(0, 2, -153, 120, 0.04, 0.18, 0xe9e4d4, { solid: false });
    for (const x of [3, 15]) w.box(x, 2, -146, 0.14, 0.05, 32, 0x55585c, { solid: false });      // crane rails
    for (let x = -120; x <= 120; x += 8) { S.put("bollard", x, 2, -130.6); w.collider(x, 2, -130.6, 0.5, 0.6, 0.5, { kind: "metal" }); w.box(x + 4, 0.2, -128.8, 0.8, 1.5, 0.35, 0x16181a, { solid: false }); }
    const cols = [0xc4513a, 0x2f7cb0, 0x3f9a66, 0xe0a531, 0xa9b0b5, 0x8a4a78];
    const cont = (x: number, y: number, z: number, c: number, yaw = 0) => { S.put("container", x, y, z, yaw, c); w.collider(x, y, z, 6.06, 2.59, 2.44, { yaw, kind: "metal" }); };
    for (let i = 0; i < 9; i++) for (let k = 0; k < 1 + Math.floor(r() * 3); k++) cont(-51 + i * 13 + r() * 0.4, 2 + k * 2.6, -166 - r() * 0.3, pick(r, cols));
    cont(-34, 2, -152, cols[1], 0.2); cont(-34.3, 4.6, -152.2, cols[0], 0.16); cont(26, 2, -156, cols[2], -0.12); cont(45, 2, -150, cols[3], PI / 2); cont(45, 4.6, -150, cols[4], PI / 2);
    // sheds, then the town on the slope behind
    const shed = [0x8fb0bd, 0xd8b48c, 0xb9c2a8, 0xc98f78, 0xa7b4c6, 0xd9cfb8]; for (let i = 0; i < 6; i++) { S.put("warehouse", -76 + i * 29, 2, -201, 0, shed[i]); w.collider(-76 + i * 29, 2, -201, 24, 7.5, 12, { kind: "metal" }); }
    const walls = [0xf2e3c6, 0xe8b79a, 0xd9dfe2, 0xf0cf98, 0xc9d6c4, 0xe3c4b4], wide: Record<string, number> = { house_a: 6.6, house_b: 8, house_c: 13 }, H = Object.keys(wide);
    for (let row = 0; row < (w.lowPower ? 2 : 3); row++) { w.box(0, 2, -240 - row * 17, 420, 1 + row * 3.2, 15, 0x7d8468); for (let x = -150 + row * 3; x < 150;) { const n = pick(r, H); x += wide[n] / 2; S.put(n, x, 3 + row * 3.2, -240 - row * 17, (r() - 0.5) * 0.05, pick(r, walls)); x += wide[n] / 2 + (r() < 0.25 ? 5 : 0.4); } }
    for (let i = 0; i < 14; i++) w.ball(-420 + i * 65, -6, -350 - r() * 40, 50 + r() * 20, 0x7f9080, { sy: 0.55 });
    // crane with a container on the hook
    const cx = 9, cz = -146; S.put("crane", cx, 2, cz - 12); for (const s of [-1, 1]) for (const t of [-1, 1]) w.collider(cx + s * 5.6, 2, cz - 12 + t * 3.15, 0.95, 24, 0.95, { kind: "metal" });
    w.collider(cx, 25.6, cz - 12, 11.5, 1.3, 7, { kind: "metal" }); w.collider(cx, 26.8, cz - 10, 2.6, 2, 30, { kind: "metal" }); w.box(cx, 26.2, cz, 2.2, 0.7, 1.8, 0x33383d, { solid: false });
    const load = w.mover(cx, 13.5, cz); load.solid(0, 0, 0, 6.06, 2.59, 2.44, { kind: "metal" }); load.group.add(modelMesh("container", cols[0]));
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6 }), cable = new THREE.Group(); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 8.7, 6), dark); m.position.set(cx + s * 0.22, 22.2, cz); m.castShadow = true; cable.add(m); } w.scene.add(cable);
    const hook = modelMesh("hook"); hook.position.set(cx, 16.65, cz); hook.scale.setScalar(1.15); w.scene.add(hook);
    const slings = new THREE.Group(); for (const s of [-1, 1]) for (const t of [-1, 1]) { const a = v3(cx, 16.62, cz), b = v3(cx + s * 2.9, 16.08, cz + t * 1.1), m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, a.distanceTo(b), 5), dark); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.sub(a).normalize()); slings.add(m); } w.scene.add(slings);
    const drop = () => { if (g.vars.drop) return; g.vars.drop = 1; hook.visible = slings.visible = false; hk.dead = cb.dead = true; sound.hit("metal"); };
    const hk = w.collider(cx, 16.5, cz, 0.95, 1.6, 0.8, { kind: "metal", onHit: drop }), cb = w.collider(cx, 18.1, cz, 0.6, 7.7, 0.24, { kind: "metal", onHit: drop });
    g.vars.drop = 0; w.updaters.push(dt => {
      if (g.vars.drop !== 1) return; load.vy -= 9.81 * dt; const p = load.group.position;
      for (const n of g.npcs) if (n.active && Math.abs(n.h.pos.x - p.x) < 3.3 && Math.abs(n.h.pos.z - p.z) < 1.6 && p.y < n.h.pos.y + 1.75) n.crush(g, "crushed");
      if (p.y <= 2) { p.y = 2; load.vy = 0; g.vars.drop = 2; load.move(0); sound.crash(); g.fx.emit(v3(cx, 2.2, cz + 1.4), 60, 0xb9ae9c, { spread: 5, size: 0.14, life: 1.5, g: 2, grow: 0.7 }); for (const n of g.npcs) if (n.h.pos.distanceTo(p) < 30) n.alert(g); }
    });
    // fishing boat
    const b = w.mover(-52, 0.2, -124); b.group.add(modelMesh("boat")); b.solid(-0.5, 0, 0, 11, 1.4, 3.7, { kind: "wood" }); b.solid(-1.9, 1.1, 0, 3.2, 2.5, 2.4, { kind: "wood" }); b.solid(2.25, 1.1, 0, 0.2, 5.1, 0.2, { kind: "wood" });
    let t0 = 0; w.updaters.push((dt, t) => { b.vy = (Math.sin(t * 0.9) * 0.12 - t0) / Math.max(dt, 0.004); t0 = Math.sin(t * 0.9) * 0.12; b.vy = clamp(b.vy, -0.3, 0.3); b.group.rotation.x = Math.sin(t * 0.7) * 0.018; });
    w.cyl(105, 0, -330, 3.2, 5, 34, 0xf0ead8, { seg: 28 }); w.cyl(105, 12, -330, 4.2, 4.6, 7, 0xb5432f, { solid: false, seg: 28 }); w.cyl(105, 34, -330, 4, 4, 0.5, 0x33383d, { solid: false, seg: 28 }); w.cyl(105, 34.4, -330, 2.4, 2.4, 3.6, 0xffe9a8, { glow: true, solid: false }); w.cyl(105, 38, -330, 0.2, 3, 3, 0xb5432f, { solid: false, seg: 28 });
    for (let i = 0; i < 9; i++) { const q = r(), x = -20 + i * 6.3 + q, z = -161 + r() * 2; if (Math.abs(x - 7.6) < 2.2) continue; S.put(i % 3 === 1 ? "sacks" : "crate", x, 2, z, q); w.collider(x, 2, z, 1.1, i % 3 === 1 ? 0.65 : 1.08, 1.1, { yaw: q, kind: "wood" }); }
    S.put("truck", 58, 2, -141, PI / 2 + 0.05, 0xd8e2ea); w.collider(58, 2, -141, 9.6, 1.2, 2.4, { yaw: 0.05, kind: "metal" }); S.put("container", 56.5, 3.16, -141, 0.05, cols[1]); w.collider(56.5, 3.16, -141, 6.06, 2.59, 2.44, { yaw: 0.05, kind: "metal" }); w.collider(61, 2.6, -141.1, 2, 2.4, 2.3, { yaw: 0.05, kind: "metal" });
    S.put("forklift", 31, 2, -149.5, 0.7); w.collider(31, 2, -149.5, 1.2, 2.2, 2, { yaw: 0.7, kind: "metal" }); S.put("pallet", -7, 2, -149.8, 0.3); S.put("pallet", -7, 2.15, -149.8, 0.36); S.put("pallet", -7, 2.3, -149.8, 0.28); for (const [x, z] of [[-17, -132.4], [21, -132.6], [-42, -132.2]]) S.put("rope", x, 2, z);
    for (const [x, z] of [[-13, -150], [-12.3, -150.4], [-12.8, -149.3]]) g.barrel(x, 2, z);
    for (let i = -2; i <= 2; i++) { S.put("lamp", i * 24, 2, -163.4); w.collider(i * 24, 2, -163.4, 0.2, 8, 0.2, { kind: "metal" }); w.box(i * 24, 10.24, -161.6, 0.26, 0.05, 0.6, 0xffe2a0, { glow: true, solid: false }); }
    S.put("mast", 17.5, 2, -133); w.windsock(17.5, 8.4, -133, () => g.wind, 1.25); S.addTo(w.scene);

    const hv = (o: Look): Look => ({ style: "vest", top: 0xf07a1a, shirt: 0x46525e, pants: 0x2f3a4a, ...o });
    g.npc({ role: "target", name: "The Smuggler", look: { skin: SKIN[1], hair: 0x2a1d14, beard: 0x2a1d14, hat: "beanie", hatColor: 0xc21f1f, style: "coat", top: 0x26282e, shirt: 0x4c5258, pants: 0x1c1d22, gloves: 0x17130f }, item: "case", at: [-24, 2, -134],
      steps: [{ at: [-24, 2, -134], face: 0.3, do: "idle", for: 4 }, { at: [-8, 2, -141], face: 0, do: "idle", for: 6 }, { at: [9, 2, -146], face: -0.2, do: "idle", for: 9 }, { at: [24, 2, -140], face: PI / 2, do: "talk", for: 8 }, { at: [9, 2, -146], face: 0.4, do: "idle", for: 8 }], exit: [[8, 2, -152], [7.6, 2, -163], [7.6, 2, -190]] });
    g.npc({ role: "civ", look: hv({ skin: SKIN[2], hat: "hardhat", hatColor: 0xf2f2ee, hair: HAIR[0], face: "d", beard: HAIR[0] }), at: [25.6, 2, -140], face: -PI / 2, steps: [{ do: "talk", for: 12 }, { do: "phone", item: "phone", for: 9 }, { do: "idle", item: null, for: 5 }], exit: [[36, 2, -146], [38, 2, -164]] });
    g.npc({ role: "civ", look: hv({ skin: SKIN[0], hat: "beanie", hatColor: 0xc21f1f, hair: HAIR[3], beard: HAIR[3] }), at: [-3, 2, -156], steps: [{ at: [-3, 2, -156], face: 0, do: "smoke", item: "cig", for: 9 }, { at: [-19, 2, -154], face: 1, do: "idle", for: 6 }, { at: [6, 2, -157], do: "phone", item: "phone", for: 7 }], exit: [[7.6, 2, -161], [7.6, 2, -190]] });
    g.npc({ role: "civ", look: hv({ skin: SKIN[3], hat: "hardhat", hatColor: 0xf2c230, hair: null, face: "b" }), item: "broom", at: [36, 2, -135], face: 0, steps: [{ do: "sweep", for: 14 }, { at: [32, 2, -136], do: "sweep", for: 9 }, { at: [38, 2, -138], do: "sweep", for: 9 }], exit: [[38, 2, -146], [38, 2, -164]] });
    g.npc({ role: "guard", name: "Minder", look: { skin: SKIN[2], hair: null, style: "jacket", top: 0x2c2f33, shirt: 0x101113, pants: 0x202226, glasses: true }, item: "pistol", at: [-36, 2, -140], steps: [{ at: [-36, 2, -140], face: 0.6, do: "idle", for: 8 }, { at: [-29, 2, -146], face: 0.8, do: "idle", for: 9 }] });
  },
};

/* ================= 2. Rooftop Soirée ================= */
const soiree: Level = {
  id: "rooftop", models: ["town", "home"], name: "Rooftop Soirée", place: "Downtown, 23:15", hook: "Fourteen guests. One of them is him.",
  story: "The arms broker never appears in photographs, so all we have is a description from a waiter. Several guests match part of it. Only one matches all of it.",
  intel: ["White dinner jacket", "Grey hair, and no glasses", "Red scarf", "Two bodyguards in black watch the roof"],
  challenge: "The short way down: send him off the roof", challengeHint: "He likes the view from the rail",
  targetsLine: "White jacket, grey hair, no glasses, red scarf", perch: [0, 74, 0], look: [0, 61, -186], arc: [0.3, 0.2], wind: 0, ambience: "party", mags: 2, parapet: 0x3a3d45, raiseTime: 3.2,
  won3: g => g.targets.some(n => n.seenBody && n.dead),
  build(g) {
    const w = g.w, r = seeded(5), Y = 60, Z = -190;
    w.sky(0x060a1c, 0x2a2350, 0x140f26, { stars: true, sun: v3(0.5, 0.42, -1), sunColor: 0xcfdcff, sunSize: 0.0009 }); const S = new Stock();
    w.light({ sun: 0xffdcb4, sunI: 1.9, from: v3(0.5, 0.9, 0.9), at: v3(0, Y, Z), sky: 0x9a90e0, ground: 0x8a5a48, hemiI: 1.75, range: 32, fog: [0x1d1a3a, 230, 1100] });
    w.ground(0x0c0d14); w.tower(0, 0, Z, 38, Y - 0.6, 24, "#2b2f3d", "#ffcf87", 0.42); w.box(0, Y - 0.6, Z, 39, 0.6, 25, 0x4a4e5c);
    for (let i = 0; i < 90; i++) { const a = (r() - 0.5) * 2.1, d = 270 + r() * 520, h = 18 + r() * r() * 120, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (Math.abs(x) < 26 && z > -230) continue; w.tower(x, 0, z, 18 + r() * 24, h, 18 + r() * 24, pick(r, ["#1c2130", "#252031", "#1a2629"]), pick(r, ["#ffd08a", "#bfe0ff"]), 0.34, false); }
    for (const [x, z, h] of [[-42, -170, 44], [44, -176, 50], [-50, -120, 30], [52, -112, 26], [-46, -230, 72], [47, -236, 66]]) { w.tower(x, 0, z, 26, h, 26, "#252031", "#ffd08a", 0.36); w.box(x, h, z, 27, 0.7, 27, 0x3a3648, { solid: false }); S.put("roofkit", x - Math.sign(x) * 6, h + 0.7, z + 6, r() * 0.6, 0xb8b4d0, 1.3); w.ball(x, h + 8.5, z, 0.22, 0xff4030, { glow: true }); w.cyl(x, h + 0.7, z, 0.06, 0.1, 7.7, 0x55566a, { solid: false }); w.halo(x, h + 8.5, z, 2.2, 0xff3020, 0.7); }
    w.box(0, 0.02, -168, 300, 0.05, 14, 0x24262e, { solid: false }); for (let i = -14; i < 14; i++) w.box(i * 9, 0.08, -168, 3, 0.03, 0.3, 0xd8d2b0, { solid: false });
    // deck
    w.box(0, Y, Z, 36, 0.06, 22, 0x7d5a3c, { kind: "wood" }); for (let i = -10; i <= 10; i++) w.box(0, Y + 0.06, Z + i, 36, 0.004, 0.04, 0x5c4029, { solid: false });
    const rail = (x1: number, z1: number, x2: number, z2: number) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / 2), a = Math.atan2(z1 - z2, x2 - x1); for (let i = 0; i < n; i++) S.put("rail_glass", x1 + (x2 - x1) * i / n, Y, z1 + (z2 - z1) * i / n, a, 0xffffff, [L / n / 2, 1, 1]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.9), new THREE.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide })); m.position.set((x1 + x2) / 2, Y + 0.55, (z1 + z2) / 2); m.rotation.y = a; w.scene.add(m); };
    rail(-18.6, Z + 11.8, 18.6, Z + 11.8); rail(-18.6, Z - 11.8, 18.6, Z - 11.8); rail(-18.6, Z - 11.8, -18.6, Z + 11.8); rail(18.6, Z - 11.8, 18.6, Z + 11.8);
    // bar, pool, booth, lights
    S.put("bar", -12, Y, Z - 7); w.collider(-12, Y, Z - 7, 7, 1.1, 0.9, { kind: "wood" }); w.collider(-12, Y + 1.1, Z - 7, 7.3, 0.07, 1.15, { kind: "wood" }); w.collider(-12, Y, Z - 9.6, 7, 2.8, 0.35, { kind: "wood" }); w.halo(-12, Y + 1.7, Z - 9, 3.4, 0xffb060, 0.22); w.box(-12, Y + 0.2, Z - 6.52, 6.6, 0.1, 0.05, 0xff5fa2, { glow: true, solid: false }); for (let k = 0; k < 2; k++) { w.box(-12, Y + 1.25 + k * 0.7, Z - 9.35, 6.6, 0.05, 0.3, 0xffc27a, { glow: true, solid: false }); for (let i = 0; i < 5; i++) S.put("stool", -14.6 + i * 1.05, Y, Z - 6.05 + r() * 0.1, r()); }
    w.box(6, Y + 0.02, Z - 4.5, 11, 0.12, 5.6, 0xcfd3dc); w.box(6, Y + 0.13, Z - 4.5, 10.2, 0.03, 4.8, 0x2fd4e6, { glow: true, solid: false }); for (const x of [2.5, 6, 9.5]) w.halo(x, Y + 0.3, Z - 4.5, 4.2, 0x20b8e0, 0.13);
    for (let i = 0; i < 4; i++) { const x = 2.6 + i * 1.7; S.put("lounger", x, Y + 0.06, Z - 9.2, PI + (r() - 0.5) * 0.2); w.collider(x, Y, Z - 9.4, 0.75, 0.4, 1.7, { kind: "wood" }); } for (const x of [3.45, 6.85]) S.put("parasol", x, Y + 0.06, Z - 9.9, r());
    S.put("booth", 14.5, Y, Z - 9); w.collider(14.5, Y, Z - 9, 3.6, 1.15, 1); w.box(14.5, Y + 0.3, Z - 8.48, 3.2, 0.5, 0.04, 0x7a4dff, { glow: true, solid: false }); for (const s of [-1, 1]) w.collider(14.5 + s * 2.6, Y, Z - 9.4, 0.9, 1.9, 0.8); w.halo(14.5, Y + 0.6, Z - 8.2, 3, 0x7a4dff, 0.3);
    for (const [x, z] of [[-17, 9], [17, 9], [-17, -10], [0, -10.5], [17, 0]]) { S.put("planter", x, Y, Z + z); w.collider(x, Y, Z + z, 1.1, 0.7, 1.1); S.put("bush", x, Y + 0.68, Z + z, r() * 6, 0xffffff, 0.85); S.put("plant_a", x + 0.1, Y + 0.72, Z + z + 0.15, r() * 6, 0xffffff, 1.5); }
    for (const [x, z] of [[-6, 3], [2.5, 6.5], [10, 4]]) { S.put("hightable", x, Y, Z + z); w.ghost = true; w.cyl(x, Y, Z + z, 0.05, 0.05, 1.05, 0); w.cyl(x, Y + 1.05, Z + z, 0.42, 0.42, 0.04, 0); w.ghost = false; w.ball(x, Y + 1.18, Z + z, 0.035, 0xffc86a, { glow: true, sy: 1.6 }); w.halo(x, Y + 1.2, Z + z, 0.7, 0xffb050, 0.5); }
    S.put("sofa_red", 13.1, Y, Z + 7.4); S.put("armchair", 15.1, Y, Z + 7.6, -0.5); w.collider(13.5, Y, Z + 7.4, 3.4, 0.45, 1); w.collider(13.5, Y + 0.45, Z + 6.98, 3.4, 0.5, 0.25); S.put("rug", 13.6, Y + 0.06, Z + 8.6, PI / 2, 0xffffff, 1.1);
    for (const z of [-11, 0, 11]) { for (const x of [-18.4, 18.4]) w.cyl(x, Y, Z + z, 0.05, 0.06, 4.2, 0x20232b, { solid: false }); for (let i = 0; i < 24; i++) { const u = i / 23, x = -18.4 + 36.8 * u, y = Y + 4.1 - Math.sin(u * PI * 3) ** 2 * 0.7; w.ball(x, y, Z + z, 0.075, 0xffdf9a, { glow: true }); w.halo(x, y, Z + z, 0.5, 0xffb860, 0.55); if (i < 23) { const v = (i + 1) / 23; w.beam([x, y + 0.07, Z + z], [-18.4 + 36.8 * v, Y + 4.17 - Math.sin(v * PI * 3) ** 2 * 0.7, Z + z], 0.012, 0x15161c); } } }
    const door: XYZ[] = [[-17, Y, Z - 5], [-17, Y, Z - 8.6]]; S.put("hut", -16.9, Y, Z - 10.4); w.collider(-16.9, Y, Z - 10.4, 3, 3, 2); w.box(-16.9, Y, Z - 9.36, 1.2, 2.2, 0.06, 0xffc27a, { glow: true, solid: false }); w.halo(-16.9, Y + 2.2, Z - 9, 2, 0xffb060, 0.35); S.addTo(w.scene);

    const T: XYZ = [4, Y, Z + 11.35];
    g.npc({ role: "target", name: "The Broker", look: { skin: SKIN[1], hair: 0x9a9da2, style: "jacket", top: 0xf4f1ea, shirt: 0x16171b, pants: 0x15161a, scarf: 0xb3151f }, item: "glass", at: [-9, Y, Z - 5.4],
      steps: [{ at: [-9, Y, Z - 5.6], face: PI, do: "drink", for: 9 }, { at: [-5.2, Y, Z + 3.4], face: -1.9, do: "talk", for: 10 }, { at: T, face: 0, do: "rail", for: 13, edge: true }, { at: [9.2, Y, Z + 4.7], face: 1.9, do: "drink", for: 9 }, { at: [2, Y, Z + 1], face: 0.5, do: "phone", item: "phone", for: 7 }, { at: [2, Y, Z + 1.2], item: "glass", do: "idle", for: 1 }], exit: door });
    const guest = (look: Look, at: XYZ, steps: Step[], item: Item | null = null) => g.npc({ role: "civ", look, at, item: item ?? undefined, face: steps[0]?.face ?? 0, steps, exit: door });
    const wj = { style: "jacket" as const, top: 0xf4f1ea, shirt: 0x16171b, pants: 0x15161a };
    guest({ ...wj, skin: SKIN[1], hair: 0x9a9da2, glasses: true, scarf: 0xb3151f }, [-6.9, Y, Z + 3], [{ face: 1.7, do: "talk", for: 14 }, { at: [-14, Y, Z + 5], face: 0, do: "drink", for: 10 }, { at: [-6.9, Y, Z + 3], face: 1.7, do: "talk", for: 12 }], "glass");      // glasses
    guest({ ...wj, skin: SKIN[0], hair: 0x1c1512, scarf: 0xb3151f }, [11, Y, Z + 3.2], [{ face: -0.9, do: "talk", for: 15 }, { at: [16.6, Y, Z + 3], face: PI / 2, do: "phone", item: "phone", for: 9 }, { at: [11, Y, Z + 3.2], face: -0.9, item: "glass", do: "drink", for: 12 }], "glass");      // dark hair
    guest({ ...wj, skin: SKIN[1], hair: 0x9a9da2, tie: 0x23407a }, [2, Y, Z + 7.6], [{ face: 2.4, do: "drink", for: 18 }, { at: [-12, Y, Z + 11.2], face: 0, do: "rail", for: 12 }, { at: [2, Y, Z + 7.6], face: 2.4, do: "talk", for: 12 }], "glass");      // no scarf
    guest({ style: "dress", top: 0x1f9b7a, skin: SKIN[2], hair: 0x1c1512, hairStyle: "long" }, [3.3, Y, Z + 6], [{ face: -0.6, do: "talk", for: 20 }]);
    guest({ style: "dress", top: 0xd23a6b, skin: SKIN[0], hair: 0xb98a4a, hairStyle: "bun" }, [-5.9, Y, Z + 1.9], [{ face: 0.2, do: "drink", for: 20 }], "glass");
    guest({ style: "dress", top: 0xe5b53a, skin: SKIN[4], hair: 0x1c1512, hairStyle: "bun" }, [12.5, Y, Z - 5.2], [{ face: 1.2, do: "dance", for: 30 }]);
    guest({ style: "shirt", top: 0x3a6fd0, skin: SKIN[3], hair: 0x1c1512, pants: 0x22242c }, [14.1, Y, Z - 5], [{ face: -1.4, do: "dance", for: 30 }]);
    guest({ style: "shirt", top: 0x7a4dff, skin: SKIN[0], hair: 0x7a2e18, beard: 0x7a2e18, hat: "cap", hatColor: 0x15151d }, [14.5, Y, Z - 9.9], [{ face: 0, do: "dance", for: 60 }]);
    guest({ style: "jacket", top: 0x1c1d24, shirt: 0xffffff, tie: 0x1c1d24, skin: SKIN[2], hair: 0x1c1512 }, [-12, Y, Z - 8.3], [{ face: 0, do: "cook", for: 14 }, { at: [-14, Y, Z - 8.3], face: 0, do: "cook", for: 9 }]);
    guest({ style: "jacket", top: 0x7a2130, shirt: 0xffffff, skin: SKIN[3], hair: null, beard: 0x1c1512 }, [13.2, Y + 0, Z + 7.5], [{ face: 0, do: "sit", for: 60 }]);
    guest({ style: "dress", top: 0xf0eee8, skin: SKIN[1], hair: 0x6b4423, hairStyle: "long", scarf: 0xb3151f }, [-12.6, Y, Z - 5.7], [{ face: PI, do: "drink", for: 16 }, { at: [-15, Y, Z + 1], face: 0.4, do: "phone", item: "phone", for: 12 }], "glass");
    const bg = { style: "jacket" as const, top: 0x0f1013, shirt: 0xf4f4f4, tie: 0x0f1013, pants: 0x0f1013, glasses: true };
    g.npc({ role: "guard", look: { ...bg, skin: SKIN[2], hair: null }, item: "pistol", at: [-1, Y, Z - 1.5], steps: [{ at: [-1, Y, Z - 1.5], face: 0, do: "idle", for: 9 }, { at: [-10, Y, Z + 0.5], face: 0.8, do: "idle", for: 9 }, { at: [2.5, Y, Z + 3], face: 0.5, do: "idle", for: 6 }] });
    g.npc({ role: "guard", look: { ...bg, skin: SKIN[0], hair: 0x1c1512 }, item: "pistol", at: [16.6, Y, Z + 9.6], steps: [{ face: -2.2, do: "idle", for: 12 }, { at: [16.6, Y, Z + 1], face: -1.7, do: "idle", for: 12 }] });
  },
};

/* ================= 3. Rear Window ================= */
const rearWindow: Level = {
  id: "windows", models: ["town", "home"], name: "Rear Window", place: "Apartment block, 21:30", hook: "Twenty windows, four killers.",
  story: "A cell of four is hiding among ordinary tenants. They have no uniform, so judge them by what they are doing. They check in with each other by radio, and if one doesn't answer, the rest vanish.",
  intel: ["One is cleaning a rifle", "One watches the street with binoculars", "Two share a room with a map on the wall: one on the radio, one with a pistol", "A camera, a frying pan or a guitar is not a weapon"],
  challenge: "Lights out: all four with headshots", targetsLine: "Rifle cleaner, lookout, radio man, gunman", perch: [0, 15, 0], look: [0, 9.4, -150], arc: [0.2, 0.13], wind: 0, ambience: "city", mags: 2, parapet: 0x4b3b34, raiseTime: 3.4, shock: 2.8,
  won3: g => g.stats.heads >= 4,
  build(g) {
    const w = g.w, r = seeded(21), Z = -150, RW = 5.2, RH = 3.3, D = 5, COLS = 5, ROWS = 4, BR = 0x6d3f33;
    w.sky(0x0a1026, 0x2c2a4a, 0x15121f, { stars: true }); const K = new Stock(); w.light({ sun: 0xffe2c0, sunI: 1.9, from: v3(0.12, 0.2, 1), at: v3(0, 7, Z), sky: 0xaab0e0, ground: 0x8a7060, hemiI: 1.35, range: 24, fog: [0x1a1830, 200, 800] });
    w.ground(0x23242b); const W = COLS * RW, X0 = -W / 2;
    for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 560, z = -210 - r() * 260; w.tower(x, 0, z, 20 + r() * 20, 14 + r() * 50, 20, pick(r, ["#231d2a", "#1d2230"]), "#ffcf87", 0.3, false); }
    w.tower(-36, 0, Z - 6, 40, 19, 16, "#3a2a28", "#ffcf87", 0.32); w.tower(36, 0, Z - 6, 40, 22, 16, "#33303a", "#ffcf87", 0.3);
    w.box(0, 0.02, Z + 13, 300, 0.04, 13, 0x34363f, { solid: false }); w.box(0, 0.03, Z + 5.5, 300, 0.1, 3, 0x5a5c66, { solid: false }); for (let i = -14; i < 14; i++) w.box(i * 7, 0.07, Z + 13, 3, 0.02, 0.25, 0xd8d2b0, { solid: false });
    for (let i = 0; i < 9; i++) { const x = -34 + i * 8.5, z = Z + 7; if (Math.abs(x) < 14) continue; K.put(i % 2 ? "tree_a" : "tree_b", x, 0.1, z, r() * 6, 0xb8c4e0); }
    for (let i = 0; i < 22; i++) { const x = (i % 2 ? 1 : -1) * (26 + r() * 70), z = -26 - Math.floor(i / 2) * 9; w.tower(x, 0, z, 20, 4 + r() * 6, 13, pick(r, ["#231d2a", "#2a2230", "#1d2230"]), "#ffcf87", 0.25, false); } for (let i = 0; i < 9; i++) { w.tower(-16 + (i % 3) * 16, 0, -62 - Math.floor(i / 3) * 22, 13, 3 + r() * 2.5, 12, "#2a2230", "#ffcf87", 0.3, false); }
    // shell: floors, party walls, brick piers
    for (let j = 0; j <= ROWS; j++) w.box(0, 1 + j * RH - 0.3, Z, W + 0.6, 0.3, D, 0x8a7a6a); w.box(0, 0, Z, W + 0.6, 0.75, D + 0.5, 0x4a3029); w.box(0, 1 + ROWS * RH, Z, W + 1.4, 1, D + 0.8, 0x4a3029);
    for (let i = 0; i <= COLS; i++) { w.box(X0 + i * RW, 1, Z, 0.24, ROWS * RH, D, 0x8a7a6a); w.box(X0 + i * RW, 1, Z + D / 2 + 0.1, 0.8, ROWS * RH, 0.35, BR); }
    for (let j = 0; j <= ROWS; j++) w.box(0, 1 + j * RH - 0.42, Z + D / 2 + 0.1, W, 0.62, 0.32, BR, { solid: j > 0 });
    // brick courses on the piers, a cornice with brackets, and window frames
    for (let i = 0; i <= COLS; i++) for (let k = 0; k < ROWS * 11; k++) for (const s of [-1, 1]) if (r() < 0.5) w.box(X0 + i * RW + s * 0.2 + (k % 2 ? 0.06 : -0.06), 1.04 + k * 0.3, Z + D / 2 + 0.28, 0.24, 0.075, 0.02, pick(r, [0x7d4a3c, 0x5f352b, 0x86523f, 0x8f5c49]), { solid: false });
    for (let i = 0; i <= COLS * 3; i++) w.box(X0 + i * RW / 3, 0.75 + ROWS * RH, Z + D / 2 + 0.42, 0.22, 0.55, 0.35, 0x7a6252, { solid: false }); w.box(0, 2 + ROWS * RH, Z + 0.2, W + 2, 0.22, D + 1.4, 0x7a6252, { solid: false }); w.box(0, 1.62 + ROWS * RH, Z + D / 2 + 0.44, W + 1.6, 0.1, 0.4, 0x8a705e, { solid: false }); K.put("roofkit", -3, 2.2 + ROWS * RH, Z - 0.6, 0.1, 0xc8c0d0, 0.8);
    // fire escape on the left, street lamps, cars, bins
    for (let j = 1; j < ROWS; j++) { K.put("escape", X0 - 1.4, 1 + j * RH, Z + D / 2 + 1); w.collider(X0 - 1.4, 1 + j * RH, Z + D / 2 + 1, 2.4, 0.08, 1.4, { kind: "metal" }); }
    for (const x of [-15.6, 16, -32, 33]) { K.put("lamp_street", x, 0.1, Z + 7.2); w.ball(x, 4.75, Z + 7.2, 0.14, 0xffe0a0, { glow: true }); w.halo(x, 4.75, Z + 7.2, 2.6, 0xffb860, 0.6); }
    K.put("car", 6, 0.04, Z + 10, PI / 2, 0x2f6f9f); w.collider(6, 0, Z + 10, 4.2, 1, 1.8, { kind: "metal" }); w.collider(6, 1, Z + 10, 2.4, 0.6, 1.6, { kind: "metal" }); K.put("car", -24, 0.04, Z + 10, -PI / 2, 0xa8433a); K.put("car", 27, 0.04, Z + 16, -PI / 2, 0xc8b070); K.put("bin", 14.3, 0.1, Z + 4.6); K.put("bin", 15.1, 0.1, Z + 4.7, 0.3); K.put("bush", -14.6, 0.1, Z + 4.4, 1); K.put("bush", -16, 0.1, Z + 4.6, 3);
    const room = (i: number, j: number, wall: number, floor: number, opt: { dark?: boolean; blind?: number } = {}) => {
      const x = X0 + (i + 0.5) * RW, y = 1 + j * RH, k = opt.dark ? 0.16 : 1, c = (h: number) => new THREE.Color(h).multiplyScalar(k).getHex();
      w.box(x, y, Z - D / 2, RW, RH, 0.2, c(wall)); w.box(x, y, Z, RW - 0.26, 0.02, D, c(floor), { solid: false }); K.put("door", x + 1.7, y, Z - D / 2 + 0.13, 0, c(0xb07a50)); w.box(x, y, Z - D / 2 + 0.12, RW - 0.24, 0.12, 0.04, c(0xf0e8dc), { solid: false }); K.put("window", x, y + 0.2, Z + D / 2 + 0.06, 0, opt.dark ? 0x8a88a0 : 0xffffff);
      if (!opt.dark) { w.box(x, y + RH - 0.36, Z, RW - 0.24, 0.05, D, c(0xf4ece0), { solid: false }); w.cyl(x, y + RH - 0.75, Z - 0.5, 0.06, 0.26, 0.2, 0xffe3ae, { glow: true, solid: false }); w.beam([x, y + RH - 0.55, Z - 0.5], [x, y + RH - 0.36, Z - 0.5], 0.012, 0x222222); w.halo(x, y + RH - 0.68, Z - 0.5, 1.3, 0xffb860, 0.38); }
      if (opt.blind) for (let q = 0; q < opt.blind; q++) w.box(x, y + RH - 0.62 - q * 0.17, Z + D / 2 - 0.12, RW - 0.9, 0.11, 0.03, c(0xe8e0d0), { solid: false });
      w.glass(x, y + 0.2, Z + D / 2 + 0.02, RW - 0.8, RH - 0.72, 0.04, 0x9fc8ff, 0.1, () => { for (const n of g.npcs) if (n.active && Math.abs(n.h.pos.x - x) < RW / 2 && Math.abs(n.h.pos.y - y) < 1) n.alert(g, 0.35); });
      return { x, y, at: (dx: number, dz: number): XYZ => [x + dx, y, Z + dz], door: [[x + 1.7, y, Z - D / 2 + 0.7]] as XYZ[] };
    };
    const table = (x: number, y: number, z: number, wd: number, d: number, c = 0x8a5a34, h = 0.74) => { w.box(x, y + h - 0.05, z, wd, 0.05, d, c, { kind: "wood" }); for (const s of [-1, 1]) for (const t of [-1, 1]) w.box(x + s * (wd / 2 - 0.05), y, z + t * (d / 2 - 0.05), 0.05, h - 0.05, 0.05, c, { solid: false }); };
    const chair = (x: number, y: number, z: number, yaw = 0) => K.put("chair", x, y, z, yaw);
    const put = (n: string, dx: number, dz: number, yaw = 0, s: number | [number, number, number] = 1, dy = 0, tint = 0xffffff) => K.put(n, q.x + dx, q.y + dy, Z + dz, yaw, tint, s);
    const pic = (x: number, y: number, c: number, wd = 0.8, h = 0.6) => { w.box(x, y, Z - D / 2 + 0.12, wd + 0.08, h + 0.08, 0.03, 0x2a1d14, { solid: false }); w.box(x, y + 0.04, Z - D / 2 + 0.15, wd, h, 0.02, c, { solid: false }); };
    const civ = (look: Look, at: XYZ, steps: Step[], item?: Item) => g.npc({ role: "civ", look, at, face: steps[0].face ?? 0, steps, item, stay: true });
    const bad = (name: string, look: Look, at: XYZ, steps: Step[], item: Item, exit: XYZ[]) => g.npc({ role: "target", name, look, at, face: steps[0].face ?? 0, steps, item, exit, armed: false });
    const S = (p: Pose, face = 0, t = 20): Step[] => [{ face, do: p, for: t }];
    let q = room(0, 0, 0xd9c08a, 0x7a5236); w.collider(q.x, q.y + 0.69, Z, 1.3, 0.05, 0.8, { kind: "wood" }); put("table_round", 0, 0, 0, 1.04); chair(q.x - 1, q.y, Z, PI / 2); chair(q.x + 1, q.y, Z, -PI / 2); pic(q.x - 1, q.y + 1.4, 0x3a7d74); w.ball(q.x, q.y + 0.85, Z, 0.05, 0xffc86a, { glow: true }); w.halo(q.x, q.y + 0.86, Z, 0.5, 0xffb050, 0.5); put("rug_round", 0, 0, 0, 1.2, 0.02); put("drawers", -1, -2.1); put("plant_c", -1.4, -2.1, 1, 0.6, 0.7); put("lamp_floor", -2.2, -1.2);
    civ({ style: "shirt", top: 0x8a2f3a, skin: SKIN[1], hair: HAIR[1] }, q.at(-1, 0), S("sit", PI / 2)); civ({ style: "dress", top: 0x3a6fa0, skin: SKIN[0], hair: HAIR[3], hairStyle: "long" }, q.at(1, 0), S("sit", -PI / 2));
    q = room(1, 0, 0x9fb8a8, 0x6a5a4a); table(q.x - 0.4, q.y, Z + 0.7, 2, 0.7, 0xd8d4cc, 0.9); w.collider(q.x - 0.4, q.y, Z - 2.1, 2.6, 0.9, 0.6); ["cupboard", "oven", "sink", "cupboard"].forEach((n, i) => put(n, -1.55 + i * 0.58, -2.05)); put("fridge", 0.85, -2.05); for (let i = 0; i < 4; i++) put("cabinet", -1.55 + i * 0.52, -2.15, 0, [1, 1, 0.7], 1.75); put("plant_c", 0.35, 0.7, 0, 0.5, 0.9); civ({ style: "shirt", top: 0xf4f4f0, skin: SKIN[2], hair: HAIR[0], beard: HAIR[0], hat: "chef", hatColor: 0xffffff }, q.at(-0.4, 0.1), S("cook"), "pan");
    q = room(2, 0, 0x5a5468, 0x4a3a34, { blind: 13 }); civ({ style: "shirt", top: 0x46525e, skin: SKIN[3], hair: HAIR[0] }, q.at(-0.6, -1), S("sit", 0.4)); chair(q.x - 0.6, q.y, Z - 1.1, 0.4);
    q = room(3, 0, 0xc98d7a, 0x7a5236); civ({ style: "shirt", top: 0x22242c, skin: SKIN[4], hair: HAIR[0] }, q.at(-0.3, 0.2), S("guitar", 0.35), "guitar"); put("stool", -0.33, 0.08, 0.3, [1, 0.6, 1]); put("rug", -0.2, 0.3, PI / 2, 1, 0.02); w.collider(q.x + 1.2, q.y, Z - 1, 0.7, 0.9, 0.5); w.box(q.x + 1.2, q.y, Z - 1, 0.7, 0.8, 0.42, 0x15161a, { solid: false }); w.box(q.x + 1.2, q.y + 0.08, Z - 0.78, 0.58, 0.5, 0.02, 0x4a4a52, { solid: false }); w.box(q.x + 1.2, q.y + 0.64, Z - 0.78, 0.58, 0.08, 0.02, 0xc9b27a, { solid: false }); pic(q.x - 1, q.y + 1.3, 0xe5b53a, 0.6, 0.8); put("sofa_blue", -1.1, -1.95, 0, 0.9); put("plant_b", -2, -0.6, 1);
    q = room(4, 0, 0x6a7a94, 0x5a4a3a, { blind: 3 }); table(q.x, q.y, Z - 1.4, 1.6, 0.7); chair(q.x, q.y, Z - 1.95); put("laptop", 0, -1.3, 0, 1.25, 0.74); civ({ style: "shirt", top: 0x7a9a4a, skin: SKIN[0], hair: HAIR[2], glasses: true }, q.at(0, -1.95), S("type")); put("bookshelf", -1.7, -2.2); for (let k = 0; k < 5; k++) put("books", -1.7, -2.15, 0, 0.98, 0.42 + k * 0.32); put("plant_a", 2, 0.8, 2); put("rug", 0, 0.2, PI / 2, 1, 0.02);
    q = room(0, 1, 0x7f8a72, 0x5a4a3a, { blind: 4 }); const rifle = q; table(q.x - 0.2, q.y, Z + 0.35, 1.7, 0.7, 0x6a5440); put("i_rifle", -0.45, 0.36, PI / 2, 1.05, 0.79); w.box(q.x + 0.42, q.y + 0.74, Z + 0.42, 0.2, 0.03, 0.2, 0xc9b27a, { solid: false }); for (let k = 0; k < 4; k++) w.cyl(q.x - 0.9 + k * 0.05, q.y + 0.74, Z + 0.58, 0.008, 0.012, 0.07, 0xd8a83a, { solid: false, seg: 8 }); chair(q.x - 0.2, q.y, Z - 0.35); bad("The Armourer", { style: "shirt", top: 0x4a4f42, skin: SKIN[1], hair: null, beard: HAIR[1] }, q.at(-0.2, -0.4), S("clean"), "brush", rifle.door); put("drawers", -1.1, -2.1); put("nightstand", 0.7, -2.1); put("lamp_floor", -2.2, -1);
    q = room(1, 1, 0xe0d4c0, 0x9a7a54); w.collider(q.x + 0.5, q.y + 0.9, Z - 0.6, 0.9, 1.1, 0.04); w.box(q.x + 0.5, q.y + 0.9, Z - 0.6, 0.9, 1.1, 0.04, 0xf4f0e4, { solid: false }); for (const s of [-1, 1]) w.beam([q.x + 0.5 + s * 0.42, q.y, Z - 0.5], [q.x + 0.5 + s * 0.08, q.y + 2.15, Z - 0.66], 0.02, 0xb08850); w.beam([q.x + 0.5, q.y, Z - 1.2], [q.x + 0.5, q.y + 2.1, Z - 0.68], 0.02, 0xb08850); w.box(q.x + 0.5, q.y + 0.86, Z - 0.56, 1, 0.04, 0.12, 0xb08850, { solid: false }); w.box(q.x + 0.42, q.y + 1.1, Z - 0.565, 0.4, 0.5, 0.02, 0x3a8fd5, { solid: false }); w.box(q.x + 0.66, q.y + 1.3, Z - 0.56, 0.25, 0.3, 0.02, 0xe5533a, { solid: false }); civ({ style: "shirt", top: 0x9fc6d8, skin: SKIN[0], hair: HAIR[5], hairStyle: "bun" }, q.at(-0.45, -0.3), S("paint", 1.2), "brush"); pic(q.x - 1.2, q.y + 1.3, 0xb0486a); pic(q.x - 0.2, q.y + 1.5, 0x3f8a5a, 0.5, 0.6); put("tvstand", -1.4, -2.1); put("plant_c", -1.9, -2.1, 0, 0.7, 0.45); put("plant_b", 2, 0.9, 2);
    q = room(2, 1, 0xb07a5a, 0x6a4a34); civ({ style: "dress", top: 0xe5533a, skin: SKIN[3], hair: HAIR[0], hairStyle: "long" }, q.at(-0.7, 0.4), S("dance", 0.7)); civ({ style: "shirt", top: 0xf0d8a0, skin: SKIN[2], hair: HAIR[0] }, q.at(0.6, 0.5), S("dance", -0.7)); w.collider(q.x - 1.8, q.y, Z - 1.6, 0.7, 1, 0.5); put("nightstand", -1.8, -1.6, 0, 1.2); w.ball(q.x - 1.8, q.y + 0.8, Z - 1.6, 0.14, 0xff8a5a, { glow: true }); w.halo(q.x - 1.8, q.y + 0.8, Z - 1.5, 0.9, 0xff7a40, 0.6); put("rug_round", 0, 0.5, 0, 1.25, 0.02); put("sofa_red", -0.3, -2, 0, 0.8);
    q = room(3, 1, 0x4a4a5a, 0x3a3a40, { dark: true });
    q = room(4, 1, 0xa8a090, 0x6a5a4a); w.cyl(q.x + 0.1, q.y, Z + 1.2, 0.02, 0.02, 1.35, 0x1b1d20, { solid: false }); w.beam([q.x - 0.3, q.y, Z + 1.5], [q.x + 0.1, q.y + 1.3, Z + 1.2], 0.02, 0x1b1d20); w.beam([q.x + 0.5, q.y, Z + 1.5], [q.x + 0.1, q.y + 1.3, Z + 1.2], 0.02, 0x1b1d20); w.box(q.x + 0.1, q.y + 1.35, Z + 1.2, 0.18, 0.13, 0.1, 0x111214, { solid: false }); w.box(q.x + 0.1, q.y + 1.48, Z + 1.2, 0.07, 0.04, 0.07, 0x111214, { solid: false }); w.cyl(q.x + 0.1, q.y + 1.36, Z + 1.27, 0.045, 0.045, 0.1, 0x222222, { solid: false }); civ({ style: "vest", top: 0x8a7a54, shirt: 0xd8d4cc, skin: SKIN[1], hair: HAIR[4], glasses: true }, q.at(0.1, 0.65), S("cook")); for (let k = 0; k < 6; k++) pic(q.x - 1.9 + (k % 3) * 0.75, q.y + 1.1 + (k > 2 ? 0.7 : 0), pick(r, [0xd8d4cc, 0x55585c, 0x8a8f94]), 0.55, 0.42); put("drawers", -1.1, -2.1, 0, 0.9);      // photographer with a tripod: a decoy
    q = room(0, 2, 0xd08aa0, 0x9a7a6a); civ({ style: "shirt", top: 0xf0eee8, skin: SKIN[0], hair: HAIR[1] }, q.at(0, 0.3), [{ at: [q.x - 1.4, q.y, Z + 0.3], do: "phone", item: "phone", for: 5 }, { at: [q.x + 1.2, q.y, Z + 0.3], do: "phone", for: 5 }]); w.collider(q.x - 1, q.y, Z - 1.7, 2, 0.5, 1.1); put("bed", -1.1, -1.45, PI / 2, 0.95); put("nightstand", 0.4, -2.1); w.ball(q.x + 0.4, q.y + 0.62, Z - 2.1, 0.11, 0xffd0a0, { glow: true }); w.halo(q.x + 0.4, q.y + 0.62, Z - 2, 0.7, 0xffb070, 0.5); pic(q.x - 1, q.y + 1.5, 0x4a6fa0);
    q = room(1, 2, 0x5f6a5a, 0x4a4036, { blind: 2 }); const hq = q; w.box(q.x - 0.6, q.y + 1, Z - D / 2 + 0.13, 1.9, 1.25, 0.03, 0xe8dcb4, { solid: false }); for (const [a, b, c, d, k] of [[-1.2, 1.2, 0.5, 0.35, 0xb8c89a], [-0.5, 1.5, 0.7, 0.5, 0xc8d4a4], [-0.1, 1.08, 0.45, 0.3, 0xb8c89a], [-1.25, 1.75, 0.4, 0.35, 0x9fc0cc]]) w.box(q.x + a, q.y + b, Z - D / 2 + 0.145, c, d, 0.02, k, { solid: false });
    for (let k = 0; k < 7; k++) { const a = q.x - 1.35 + r() * 1.5, b = q.y + 1.12 + r(); w.box(a, b, Z - D / 2 + 0.17, 0.07, 0.07, 0.03, 0xd21f1f, { solid: false }); w.beam([a, b, Z - D / 2 + 0.18], [q.x - 0.6, q.y + 1.6, Z - D / 2 + 0.18], 0.007, 0xd21f1f); }
    table(q.x - 1, q.y, Z - 0.9, 1.3, 0.7, 0x4a3a2c); w.box(q.x - 1, q.y + 0.74, Z - 0.9, 0.55, 0.3, 0.3, 0x2f3a2f, { solid: false }); for (let k = 0; k < 3; k++) w.cyl(q.x - 1.17 + k * 0.1, q.y + 0.8, Z - 0.74, 0.025, 0.025, 0.05, 0xa8a89a, { solid: false, seg: 8 }); w.beam([q.x - 1.2, q.y + 1.04, Z - 0.95], [q.x - 1.3, q.y + 1.75, Z - 1], 0.006, 0x9aa0a6); w.ball(q.x - 0.85, q.y + 0.95, Z - 0.73, 0.02, 0xff3a2a, { glow: true }); w.halo(q.x - 0.85, q.y + 0.95, Z - 0.7, 0.16, 0xff3020, 0.8);
    bad("The Handler", { style: "jacket", top: 0x3a3f46, shirt: 0x8a8f94, skin: SKIN[2], hair: HAIR[0] }, q.at(-0.9, -0.2), S("radio", 0.3), "radio", hq.door); bad("The Gunman", { style: "jacket", top: 0x5a3a24, shirt: 0x1c1d22, skin: SKIN[0], hair: HAIR[3] }, q.at(1.1, 0.5), [{ at: [q.x + 1.3, q.y, Z + 0.6], face: 0, do: "idle", for: 5 }, { at: [q.x + 0.4, q.y, Z + 1.1], face: -0.4, do: "idle", for: 6 }], "pistol", hq.door);
    q = room(2, 2, 0x4a5a6a, 0x3a3a40, { dark: true }); q = room(3, 2, 0xc8b8d8, 0x8a6a54); for (let k = 0; k < 2; k++) { put("bookshelf", -1.6 + k * 1.25, -2.15, 0, 1, 0, 0xb08060); w.collider(q.x - 1.6 + k * 1.25, q.y, Z - 2.1, 1.2, 2.1, 0.35, { kind: "wood" }); for (let j = 0; j < 5; j++) put("books", -1.6 + k * 1.25, -2.1, (j + k) % 2 ? PI : 0, 1, 0.42 + j * 0.32); }
    civ({ style: "shirt", top: 0x6a4a8a, skin: SKIN[1], hair: HAIR[4], hairStyle: "bun", glasses: true }, q.at(0.2, 0.2), S("sit", -0.3)); put("armchair", 0.24, 0.08, -0.3, 0.92); put("lamp_floor", 1.15, -0.3); w.halo(q.x + 1.15, q.y + 1.45, Z - 0.3, 0.7, 0xffb860, 0.5); put("rug", 0, 0.8, PI / 2, 1, 0.02);
    q = room(4, 2, 0x7a6a5a, 0x4a4036, { blind: 6 }); bad("The Lookout", { style: "sweater" as never, top: 0x23303a, skin: SKIN[1], hat: "cap", hatColor: 0x1c1d22, hair: HAIR[0] }, q.at(-0.5, 1.2), [{ face: 0.25, do: "binoc", for: 9 }, { face: -0.35, do: "binoc", for: 8 }], "binoc", q.door); chair(q.x + 0.9, q.y, Z + 0.4, -0.5); put("nightstand", 1.5, 0.6); put("sofa_blue", -1, -1.9);
    q = room(0, 3, 0x4a4a5a, 0x3a3a40, { dark: true }); q = room(1, 3, 0xf0d8a0, 0x9a7a54); civ({ style: "shirt", top: 0x2fa08a, skin: SKIN[4], hair: HAIR[0] }, q.at(0, 0.6), S("sweep"), "broom"); pic(q.x - 0.8, q.y + 1.4, 0x7a4dff); put("sofa_blue", -0.8, -1.9); put("table_round", 1.2, -0.7, 0, 0.7); put("plant_b", -2, 0.6, 2);
    q = room(2, 3, 0x8ab0c8, 0x6a5a4a); civ({ style: "robe", top: 0xf0eee8, skin: SKIN[0], hair: HAIR[3], hairStyle: "bun" }, q.at(-0.4, 0.5), S("pray", 0)); w.box(q.x - 0.4, q.y + 0.02, Z + 0.5, 0.7, 0.02, 1.6, 0x7a4dff, { solid: false }); put("plant_a", -1.9, 0.2, 1, 1.4); put("plant_c", 0.7, -2, 0, 1.2); put("plant_b", 1.6, 0.8, 4); put("tvstand", -1, -2.1); pic(q.x - 0.9, q.y + 1.3, 0xf0d8a0, 1, 0.7);
    q = room(3, 3, 0x9a8a6a, 0x6a4a34, { blind: 13 }); q = room(4, 3, 0x7ab08a, 0x7a5236); civ({ style: "shirt", top: 0xd23a6b, skin: SKIN[2], hair: HAIR[0], hairStyle: "long" }, q.at(-0.4, 0.7), S("binoc", 0.6), "phone"); pic(q.x - 0.9, q.y + 1.4, 0xe5b53a); put("sofa_red", -0.8, -1.95, 0, 0.85); put("tv", 1.4, 0.1, 2.4, 0.8, 0.46); put("tvstand", 1.4, 0.1, 2.4, 0.6); put("plant_a", -2, 0.4);
    K.addTo(w.scene);
    g.vars.radio = 50;
  },
  update(g, dt) {
    if (g.phase !== "play" || g.alarm || !g.left) return; g.vars.radio -= dt;
    if (g.vars.radio <= 0) { if (g.targets.some(n => n.dead || n.state === "alert")) g.raiseAlarm(null, "Someone missed the radio check!"); else g.message("They checked in. All four answered", "warn"); g.vars.radio = 50; }
  },
};

/* ================= 4. For Whom the Bell Tolls ================= */
const bell: Level = {
  id: "bell", models: ["abbey"], name: "For Whom the Bell Tolls", place: "Mountain monastery, 07:00", hook: "Your rifle is loud. The bell is louder.",
  story: "A warlord and his three lieutenants have taken over a monastery. The suppressor is gone, and the valley carries every sound. Fire only while the bell is ringing: 16 seconds at a time.",
  intel: ["Four targets, all in black berets", "Soldiers in helmets guard them: the first head shot only knocks the helmet off", "The monks in brown robes are hostages. They won't give you away", "One shot outside the bell only puts them on guard. A second one gives you away", "Scare a target and he runs indoors. He comes back out after a while"],
  challenge: "Perfect cover: every shot under the bell", targetsLine: "Black berets", perch: [0, 66, -92], look: [0, 40, -372], arc: [0.22, 0.14], loud: true, wind: 2.2, windGust: 0.5, ambience: "wind", mags: 4, parapet: 0x8a8a88, raiseTime: 9, shock: 8, sight: 9, regroup: 9, guardAim: 0.12,
  won3: g => g.stats.heardShots === 0,
  build(g) {
    const w = g.w, r = seeded(33), Z = -372, S = new Stock(); w.groundY = -40;
    w.sky(0x4f86c6, 0xdce9f2, 0xb7c6cf, { sun: v3(0.6, 0.5, -0.8), sunColor: 0xfff0d0 }); w.light({ sun: 0xfff0d8, sunI: 3.2, from: v3(0.55, 0.75, 0.6), at: v3(0, 40, Z), sky: 0xcfe0f5, ground: 0x8a7f6c, hemiI: 1.1, range: 48, fog: [0xd3e2ec, 420, 1700] }); w.ground(0x5f7352);
    for (let i = 0; i < 16; i++) { const k = (170 + r() * 110) / 0.6; S.put(`peak_${i % 3}`, -900 + i * 120 + r() * 50, -44, -900 - r() * 420, r() * 6, 0xffffff, [k, 260 + r() * 240, k]); } for (let i = 0; i < 11; i++) { const k = 105 + r() * 30; S.put("foothill", (i - 5) * 105, -42, -560 - r() * 100, r() * 6, 0xccd0c8, [k, 85 + r() * 60, k]); }
    // the rock, its terraces and the monastery. The model shows it all, the boxes below are what bullets hit
    S.put("crag", 0, -42, Z - 8, 0, 0xffffff, [1, 1, 0.66]); S.put("abbey", 0, 0, Z); w.ghost = true; const ST = 0;
    w.box(0, 28, Z + 2, 66, 4, 24, ST); w.box(0, 32, Z - 13, 62, 4, 14, ST); w.box(-13, 36, Z - 22, 40, 4, 14, ST);
    const wall = (x: number, y: number, z: number, wd: number) => { w.box(x, y, z, wd, 0.55, 0.45, 0); };
    wall(-21, 32, Z + 13.6, 22); wall(20, 32, Z + 13.6, 24); wall(-20, 36, Z - 6.3, 20); wall(14, 36, Z - 6.3, 30);
    const house = (x: number, y: number, z: number, wd: number, h: number, d: number, dome = false) => { w.box(x, y, z, wd, h, d, 0); if (dome) { w.cyl(x, y + h, z, 3.1, 3.2, 1.3, 0); w.collider(x, y + h + 1.2, z, 4.4, 2.6, 4.4); } };
    house(-25, 36, Z - 14, 10, 5, 6); house(16, 36, Z - 15.4, 13, 6, 7, true); house(-22, 40, Z - 24, 12, 5.5, 6); house(27, 36, Z - 14, 7, 4.4, 5); house(-27, 32, Z - 2, 7, 4, 5);
    // stairs
    for (let i = 0; i < 10; i++) { w.box(2, 32 + i * 0.4, Z - 3.6 - i * 0.26, 4, 0.4, 3 - i * 0.2, 0xc9baa0); w.box(-6, 36 + i * 0.4, Z - 12.4 - i * 0.26, 3, 0.4, 3 - i * 0.2, 0xc9baa0); }
    // bell tower with a swinging bell
    const tx = 4, tz = Z - 19; w.box(tx, 36, tz, 6, 13, 6, 0xd8cbb2); for (const s of [-1, 1]) for (const t of [-1, 1]) w.box(tx + s * 2.6, 49, tz + t * 2.6, 0.8, 4.6, 0.8, 0xd8cbb2); w.box(tx, 53.6, tz, 6.8, 0.6, 6.8, ST);
    const b = new THREE.Group(), bm = modelMesh("bell"); bm.position.y = -2.45; bm.scale.setScalar(0.88); b.add(bm); b.position.set(tx, 53.2, tz); w.scene.add(b); g.vars.bell = 5; g.vars.toll = 0; g.w.updaters.push(() => { b.rotation.z = Math.sin(g.vars.swing ?? 0) * 0.62 * (g.vars.amp ?? 0); });
    for (let i = 0; i < (w.lowPower ? 30 : 60); i++) { const a = r() * 6.28, u = r() * 0.8, d = 74 * (1 - 0.32 * u ** 0.8) * 0.96; S.put(i % 2 ? "pine_a" : "pine_b", Math.cos(a) * d, -42 + u * 71 - 1, Z - 8 + Math.sin(a) * d * 0.66, r() * 6, 0xdfe8e0, 8 + r() * 6); }
    for (const [x, z] of [[-29, 8], [-19, 2.6], [-11, 1], [9, 1.5], [15.5, 3], [28, 4], [30.5, 9]]) S.put("olive", x, 32, Z + z, r() * 6, 0xf0f4d0, 0.8 + r() * 0.35);
    for (const [x, y, z] of [[-27.6, 36, -10.6], [-22.4, 36, -10.6], [12.6, 36, -11.4], [19.4, 36, -11.4], [-24.4, 40, -20.6], [-19.6, 40, -20.6], [1.4, 36, -15.6], [6.6, 36, -15.6], [-5, 32, 12.6], [-2, 32, 12.6]]) S.put("pot", x, y, Z + z, r() * 6, 0xffffff, 0.85); for (const [x, y, z] of [[9.5, 32, 3], [-24, 36, -10.4], [-17, 40, -20.4]]) S.put("bench", x, y, Z + z);
    w.cyl(2, 32, Z + 6, 1.5, 1.7, 0.8, ST); w.cyl(2, 32.7, Z + 6, 1.25, 1.25, 0.12, 0x5ab0c8, { solid: false }); w.cyl(2, 32.8, Z + 6, 0.16, 0.2, 1.1, ST);
    for (const [x, y, z] of [[-14, 32, Z + 5], [-13, 32, Z + 5.4], [23, 32, Z + 7], [24.2, 32, Z + 7.5], [23.6, 33, Z + 7.2]]) { S.put("ammo", x, y, z, x, 0xffffff, [1, 1.55, 1.4]); w.collider(x, y, z, 1, 1, 1, { kind: "wood", yaw: x }); }
    w.ghost = false; S.addTo(w.scene);
    const be = { style: "jacket" as const, top: 0x46502f, shirt: 0x2c3320, pants: 0x3a4228, shoes: 0x120e0b, hat: "beret" as const, hatColor: 0x121214 }, so = { style: "jacket" as const, top: 0x6a7048, shirt: 0x46502f, pants: 0x59603d, hat: "helmet" as const, hatColor: 0x4a5236 };
    g.npc({ role: "target", name: "The Warlord", look: { ...be, skin: SKIN[1], beard: 0x3b2618, hair: 0x3b2618, glasses: true, armband: 0xb3151f, style: "coat" }, at: [16, 36, Z - 8.6], steps: [{ at: [16, 36, Z - 8.6], face: 0, do: "idle", for: 10 }, { at: [9, 36, Z - 8.4], face: 0.2, do: "smoke", item: "cig", for: 12 }, { at: [18.4, 36, Z - 8.6], face: -0.3, do: "binoc", item: "binoc", for: 10 }], exit: [[27, 36, Z - 9], [31, 36, Z - 11], [31, 36, Z - 19]] });
    g.npc({ role: "target", name: "Lieutenant", look: { ...be, skin: SKIN[2], hair: 0x1c1512 }, item: "pistol", at: [-20, 36, Z - 8.4], steps: [{ at: [-20, 36, Z - 8.4], face: 0, do: "idle", for: 12 }, { at: [-14, 36, Z - 8.4], face: 0.3, do: "phone", for: 10 }], exit: [[-14, 36, Z - 9.4], [-14, 36, Z - 14.6]] });
    g.npc({ role: "target", name: "Lieutenant", look: { ...be, skin: SKIN[0], hair: 0xb98a4a }, item: "rifle", at: [-17, 32, Z + 7], steps: [{ at: [-17, 32, Z + 7], face: 0, do: "guard", for: 9 }, { at: [-8, 32, Z + 9], face: 0.2, do: "guard", for: 9 }], exit: [[-22, 32, Z + 2.6], [-22, 32, Z - 5]] });
    g.npc({ role: "target", name: "Lieutenant", look: { ...be, skin: SKIN[3], hair: 0x1c1512, beard: 0x1c1512 }, at: [-15, 40, Z - 18.4], face: 0, steps: [{ face: 0, do: "binoc", item: "binoc", for: 12 }, { at: [-9, 40, Z - 18.4], face: 0.4, do: "smoke", item: "cig", for: 10 }], exit: [[-13.4, 40, Z - 20], [-13.4, 40, Z - 27]] });
    g.npc({ role: "guard", helmet: true, look: { ...so, skin: SKIN[1] }, item: "rifle", at: [8, 32, Z + 10], steps: [{ at: [8, 32, Z + 10], face: 0, do: "guard", for: 7 }, { at: [24, 32, Z + 10], face: 0, do: "guard", for: 7 }] });
    g.npc({ role: "guard", helmet: true, look: { ...so, skin: SKIN[2] }, item: "rifle", at: [-26, 32, Z + 10], face: 0.2, steps: [{ face: 0.2, do: "guard", for: 12 }, { face: -0.3, do: "guard", for: 9 }] });
    const monk = (at: XYZ, s: Step[], k: number) => g.npc({ role: "civ", look: { style: "robe", top: 0x6b4a2c, skin: SKIN[k], hair: null, beard: k % 2 ? 0x8a8a8a : undefined }, at, steps: s, face: s[0].face ?? 0, stay: true, blind: true });
    monk([4.6, 32, Z + 7.6], [{ face: -2, do: "pray", for: 30 }], 1); monk([0, 32, Z + 8.4], [{ face: 2.4, do: "pray", for: 30 }], 2); monk([12.4, 36, Z - 10.6], [{ face: 0, do: "tied", for: 99 }], 0); monk([-24, 32, Z + 6], [{ at: [-24, 32, Z + 6], face: 0.5, do: "sweep", for: 12 }], 3);
  },
  update(g, dt) {
    const v = g.vars; v.bell -= dt; const on = v.bell < 0; g.masked = on; if (on) { v.swing = (v.swing ?? 0) + dt * 3.4; v.amp = Math.min(1, (v.amp ?? 0) + dt * 1.6); if ((v.toll -= dt) <= 0) { v.toll = 0.92; sound.bell(); } if (v.bell < -16) { v.bell = 7; v.toll = 0; } } else { v.amp = Math.max(0, (v.amp ?? 0) - dt * 0.8); v.swing = (v.swing ?? 0) + dt * 3.4; }
  },
};

/* ================= 5. Last Train ================= */
const train: Level = {
  id: "train", models: ["rail"], name: "Last Train", place: "Canyon viaduct, 16:50", hook: "Five men, one minute, and it doesn't stop.",
  story: "The gang that robbed the mint is leaving by rail. The line crosses one viaduct, and that is your only window. Aim ahead of them: the train covers about four metres while your bullet is in the air.",
  intel: ["Five gunmen in red neckerchiefs ride the train", "The driver and the tied-up clerk are innocent", "Some fool loaded fuel drums on the flatcar", "Lead them: at 230 m aim about 2 m ahead"],
  challenge: "Express delivery: kill two or more with the fuel drums", targetsLine: "Red neckerchiefs", perch: [0, 38, 0], look: [-40, 27, -226], arc: [0.8, 0.22], wind: 1.5, windGust: 0.8, ambience: "wind", mags: 3, parapet: 0xa8643c, raiseTime: 6, guardAim: 0.12,
  won3: g => g.stats.envKills >= 2,
  build(g) {
    const w = g.w, r = seeded(8), Z = -226, Y = 24, S = new Stock(); w.sky(0x3f7fc0, 0xf4cf9a, 0xc98d63, { sun: v3(-0.9, 0.3, -0.7), sunColor: 0xffe0a0 });
    w.light({ sun: 0xffd9a0, sunI: 3.4, from: v3(-0.5, 0.65, 0.75), at: v3(0, 14, Z), sky: 0xf0d8c0, ground: 0xa8643c, hemiI: 1.05, range: 150, fog: [0xf0c898, 330, 1500] }); w.ground(0xb87a4c);
    const mesa = (x: number, z: number, wd: number, h: number, d: number) => S.put(`mesa_${Math.floor(r() * 3)}`, x, -0.5, z, r() * 6, 0xffffff, [wd, h, d]);
    for (let i = 0; i < 15; i++) mesa(-760 + i * 110 + r() * 40, -560 - r() * 420, 80 + r() * 90, 60 + r() * 100, 80 + r() * 60); mesa(-196, Z - 8, 130, Y + 14, 150); mesa(196, Z - 8, 130, Y + 18, 150); mesa(-120, -330, 60, 58, 50); mesa(120, -345, 70, 70, 50);
    w.box(0, 0.03, Z + 8, 700, 0.05, 15, 0x4f97a0, { solid: false }); w.box(0, 0.02, Z + 8, 700, 0.04, 19, 0xd8b080, { solid: false });
    const free = () => { let z = Z + 8; while (Math.abs(z - Z - 8) < 9.5) z = Z - 22 + r() * 84; return z; }, few = w.lowPower ? 0.5 : 1;
    for (let i = 0; i < 90 * few; i++) S.put(pick(r, ["rock_a", "rock_b", "rock_c"]), (r() - 0.5) * 240, -0.1, free(), r() * 6, pick(r, [0xffffff, 0xe8c8b0, 0xd8b8a0]), 0.6 + r() * r() * 4.5);
    for (let i = 0; i < 50 * few; i++) S.put(pick(r, ["cactus_a", "cactus_b", "cactus_c", "cactus_d"]), (r() - 0.5) * 230, 0, free(), r() * 6, 0xffffff, 1.8 + r() * 2.8); for (let i = 0; i < 70 * few; i++) S.put("drybush", (r() - 0.5) * 240, -0.05, free(), r() * 6, 0xffffff, 0.5 + r() * 0.7);
    // viaduct on arches
    for (let i = -8; i <= 8; i++) S.put("arch", i * 18, 0, Z); S.addTo(w.scene); w.ghost = true;
    w.box(0, Y - 1.4, Z, 290, 1.4, 4.6, 0xc9a27a); for (const s of [-1, 1]) w.box(0, Y, Z + s * 2.2, 290, 0.35, 0.25, 0xb08a62); for (let i = -7; i <= 7; i++) { w.box(i * 18, 0, Z, 3, Y - 1.4, 4, 0xb8906a); w.box(i * 18, 0, Z, 4, 2, 5, 0xa8805a); }
    // train, running left to right. Local x is measured from the middle.
    const T: Mover = w.mover(-172, Y + 0.2, Z); T.vx = 0; const C = new Stock(); for (const [n, x] of [["loco", 25], ["flatcar", 15], ["boxcar", 5], ["flatcar", -5], ["gondola", -15], ["caboose", -25]] as const) C.put(n, x, 0, 0);
    const metal = { kind: "metal" as const }, wood = { kind: "wood" as const }, under = (x: number) => T.solid(x, 0.55, 0, 9, 0.35, 2, metal), flat = (x: number) => { under(x); T.solid(x, 0.9, 0, 9, 0.2, 2.8, wood); }, crate = (x: number, z: number, s: number, yaw = 0) => { C.put("crate", x, 1.1, z, yaw, 0xffffff, s); T.solid(x, 1.1, z, 1.08 * s, 1.08 * s, 1.08 * s, wood); };
    let x = 25; under(x); T.solid(x + 1.2, 1.2, 0, 6, 1.9, 1.5, metal); T.solid(x - 3, 0.9, 0, 2.6, 1.3, 2.7, metal); T.solid(x - 3, 3.3, 0, 3, 0.2, 3, metal); for (const s of [-1, 1]) for (const t of [-1, 1]) T.solid(x - 3 + s * 1.2, 2.2, t * 1.25, 0.16, 1.1, 0.16, metal);
    x = 15; flat(x); crate(x, 0, 0.83); crate(x - 3, -0.6, 1, 0.1); crate(x - 1.9, -0.7, 0.85, -0.15);
    x = 5; flat(x); T.solid(x, 1.1, -1.3, 9, 2.6, 0.14, wood); T.solid(x, 3.7, 0, 9.2, 0.22, 3, wood); for (const s of [-1, 1]) { T.solid(x + s * 3.3, 1.1, 1.3, 2.4, 2.6, 0.14, wood); T.solid(x + s * 4.45, 1.1, 0, 0.12, 2.6, 2.7, wood); }
    x = -5; flat(x); for (const [a, b] of [[0, 0], [0.62, 0.1], [0.3, -0.55], [-0.35, -0.5]]) g.barrel(x + a, 1.1, b, T); crate(x + 3.6, 0, 0.9);
    x = -15; under(x); T.solid(x, 0.9, 0, 9, 1.5, 2.7, metal);
    x = -25; under(x); T.solid(x - 1.2, 0.9, 0, 5.6, 2.6, 2.6, wood); T.solid(x - 1.2, 3.5, 0, 6.2, 0.2, 3, wood); T.solid(x + 3.1, 0.9, 0, 3, 0.2, 2.6, wood); w.ghost = false; C.addTo(T.group);
    const gang = (o: Look): Look => ({ style: "jacket", top: 0x4a3a2c, shirt: 0xc9b8a0, pants: 0x2f2a28, scarf: 0xc21f1f, hat: "fedora", hatColor: 0x3a2a1e, ...o });
    const add = (role: "target" | "civ", name: string, look: Look, at: XYZ, steps: Step[], item?: Item) => g.npc({ role, name, look, at, face: steps[0].face ?? 0, steps, item, carrier: T, stay: true });
    add("target", "Boss", gang({ skin: SKIN[1], hair: 0x8a8a8a, beard: 0x8a8a8a, top: 0x15161a, hatColor: 0x15161a }), [-21.6, 1.1, 0.3], [{ face: 0.1, do: "smoke", item: "cig", for: 30 }]);
    add("target", "Gunman", gang({ skin: SKIN[2] }), [-6.2, 1.1, 0.5], [{ face: 0.2, do: "guard", for: 30 }], "rifle"); add("target", "Gunman", gang({ skin: SKIN[0], top: 0x5a4a34, hair: 0xb98a4a }), [-3, 1.1, 0.6], [{ face: -0.3, do: "guard", for: 12 }, { at: [-2.4, 1.1, 0.7], face: 0.3, do: "idle", for: 9 }], "rifle");
    add("target", "Roof man", gang({ skin: SKIN[3], top: 0x3a4a3a }), [2, 3.92, 0.2], [{ at: [2, 3.92, 0.2], face: 0, do: "guard", for: 5 }, { at: [8, 3.92, 0.2], face: 0.3, do: "guard", for: 5 }], "rifle"); add("target", "Gunman", gang({ skin: SKIN[1], top: 0x6a3a2c, hair: 0x1c1512 }), [15.9, 1.1, 0.5], [{ face: 0.5, do: "drink", for: 20 }], "glass");
    add("civ", "Clerk", { style: "shirt", top: 0xf0eee8, skin: SKIN[0], hair: 0x6b4423, glasses: true, tie: 0x23407a, pants: 0x3a3f4a }, [5, 1.1, 0.35], [{ face: 0, do: "tied", for: 99 }]); add("civ", "Driver", { style: "shirt", top: 0x3a5f8a, skin: SKIN[2], hair: 0x8a8a8a, beard: 0x8a8a8a, hat: "cap", hatColor: 0x23303a }, [22, 1.0, 0.3], [{ face: 0.9, do: "cook", for: 99 }]);
    g.vars.puff = 0;
  },
  update(g, dt) {
    const T = g.w.movers[0]; if (g.phase !== "play") return; T.vx += (5.6 - T.vx) * Math.min(1, dt * 2); if ((g.vars.puff -= dt) < 0) { g.vars.puff = 0.16; const p = T.group.position; g.fx.emit(v3(p.x + 28.8, p.y + 4.5, p.z), 2, 0xe8e4de, { dir: v3(-0.4, 1, 0), speed: 3, spread: 0.3, size: 0.3, life: 2.6, g: -0.8, grow: 1.5 }); }
    if (T.group.position.x > 150 && g.left > 0) g.lose("The train reached the tunnel.");
  },
};

/* ================= 6. Glint ================= */
interface Nest { at: XYZ; user: Npc | null }
const glint: Level = {
  id: "glint", models: ["ruins", "town"], name: "Glint", place: "Ruined city, winter", hook: "They have rifles like yours.",
  story: "Three enemy snipers own this square. They move after every shot. You will only see a lens catch the light, and when it burns white, they are about to fire.",
  intel: ["Three snipers in white hoods, moving between windows", "A glint means one is aiming at you. Shoot first, or duck", "Hold Space (or DUCK) to hide behind the wall", "Helmets on sticks are bait"],
  challenge: "Untouched: don't take a single hit", targetsLine: "Watch for a glint", perch: [0, 17, 0], look: [0, 10, -205], arc: [0.36, 0.14], wind: -3, windGust: 1.6, ambience: "wind", mags: 4, parapet: 0x8f949c, raiseTime: 99,
  won3: g => g.stats.taken === 0,
  build(g) {
    const w = g.w, r = seeded(64); w.sky(0x8fa3b8, 0xc6d0da, 0xb8c2cc, {}); w.light({ sun: 0xf0f4ff, sunI: 2, from: v3(-0.45, 0.8, 0.7), at: v3(0, 6, -205), sky: 0xdfe8f5, ground: 0x8a93a0, hemiI: 1.5, range: 66, fog: [0xc6d0da, 150, 520] }); w.ground(0xe6ebf1);
    const nests: Nest[] = [], SN = 0xf2f6fb, S = new Stock();
    // a ruined façade: a wall with real window holes, floors behind it, a broken top
    const ruin = (cx: number, z: number, cols: number, rows: number, c: number, open: string[]) => {
      const CW = 3.4, RH = 3.6, W = cols * CW, D = 7, x0 = cx - W / 2;
      for (let j = 0; j < rows; j++) {
        const y = j * RH; w.box(cx, y + RH - 0.3, z - D / 2, W, 0.3, D, new THREE.Color(c).multiplyScalar(0.7).getHex()); w.box(cx, y, z - D, W, RH, 0.4, new THREE.Color(c).multiplyScalar(0.42).getHex());
        for (let i = 0; i < cols; i++) {
          const x = x0 + (i + 0.5) * CW, hole = j === 0 ? r() < 0.4 : true; let bay = hole ? pick(r, ["bay", "bay_b"]) : "bay_shut"; w.ghost = true; w.box(x - CW / 2 + 0.45, y, z, 0.9, RH, 0.45, c); w.box(x + CW / 2 - 0.45, y, z, 0.9, RH, 0.45, c); w.box(x, y, z, CW - 1.8, hole ? 1 : RH, 0.45, c); if (hole) { w.box(x, y + 2.7, z, CW - 1.8, RH - 2.7, 0.45, c); }
          if (hole) { const id = `${i},${j}`; if (open.includes(id)) nests.push({ at: [x, y, z - 0.95], user: null }); else if (r() < 0.45) { bay = "bay_boards"; w.box(x, y + 1 + r() * 0.5, z - 0.1, CW - 1.7, 0.22, 0.07, 0x6b5238, { kind: "wood" }); w.box(x, y + 1.9 + r() * 0.3, z - 0.1, CW - 1.7, 0.22, 0.07, 0x6b5238, { kind: "wood" }); } }
          w.ghost = false; S.put(bay, x, y, z, 0, c);
        }
      }
      for (let i = 0; i < cols * 2; i++) { const h = r() * r() * 3.4, x = x0 + (i + 0.5) * CW / 2; if (h < 0.1) continue; w.collider(x, rows * RH, z, CW / 2, h, 0.45); const [n, k] = h < 0.85 ? ["a", 0.5] as const : h < 1.9 ? ["b", 1.3] as const : ["c", 2.6] as const; S.put("top_" + n, x, rows * RH, z, 0, c, [1, h / k, 1]); }
      for (const s of [-1, 1]) w.box(cx + s * W / 2, 0, z - D / 2, 0.45, rows * RH + r() * 2, D, c); w.box(cx, rows * RH, z - D / 2 - 0.4, W, 0.14, D - 0.9, SN, { solid: false });
      for (let i = 0; i < 5; i++) S.put(i % 2 ? "rubble_0" : "rubble_1", cx + ((i + r()) / 5 - 0.5) * W, 0, z + 1.4 + r() * 2.5, r() * 6, 0xffffff, 0.8 + r() * 0.6); for (let i = 0; i < 6; i++) w.ball(cx + (r() - 0.5) * W, -0.1, z + 1 + r() * 4, 0.7 + r() * 1.2, SN, { sy: 0.4, sx: 1.5 });
    };
    ruin(-44, -196, 6, 3, 0x8a7a70, ["1,1", "4,2"]); ruin(-17, -214, 6, 4, 0x9a8f84, ["0,2", "3,1", "5,3"]); ruin(14, -222, 6, 3, 0x7f8790, ["1,2", "4,1"]); ruin(45, -200, 6, 4, 0x94796a, ["0,1", "2,3", "5,2"]);
    w.box(0, 0.02, -118, 700, 0.05, 34, 0xa9c0cf, { solid: false }); for (let i = 0; i < 26; i++) w.box((r() - 0.5) * 240, 0.06, -118 + (r() - 0.5) * 28, 4 + r() * 9, 0.05, 2 + r() * 4, 0xdfe9f0, { yaw: r() * 3, solid: false }); for (const z of [-101, -135]) w.box(0, 0, z, 700, 1, 1.2, 0x7f868d, { solid: false });
    w.box(28, 1.2, -118, 7, 0.8, 38, 0x7f7a76); for (const s of [-1, 1]) w.box(28 + s * 3.3, 2, -118, 0.4, 0.9, 38, 0x8f8a86); for (const z of [-109, -127]) w.box(28, 0, z, 6, 1.3, 2, 0x6f6a66);
    for (let i = 0; i < 20; i++) { const x = (i % 2 ? 1 : -1) * (17 + r() * 75), z = -30 - Math.floor(i / 2) * 6.5, h = 3 + r() * 4, wd = 10 + r() * 6; const n = i % 3 ? "house_c_snow" : "house_d_snow"; S.put(n, x, i % 3 ? h * 0.35 - 2.5 : 0, z, i % 3 ? 0 : r() * 0.4 - 0.2, pick(r, [0xb8a498, 0xa8b0ba, 0xc0a090]), i % 3 ? wd / 13 : 1.1); w.collider(x, 0, z, wd, h, 7.5); }
    // church with a broken spire
    S.put("church", -1, 0, -252, 0, 0xffffff, 1.15); w.collider(-1, 0, -252, 13.8, 16, 16); w.collider(-1, 0, -243.7, 6, 27.5, 6);
    for (let i = 0; i < (w.lowPower ? 14 : 30); i++) S.put(pick(r, ["house_a_snow", "house_b_snow"]), -200 + i * (w.lowPower ? 28 : 13.4) + r() * 6, 0, -275 - r() * 70, (r() - 0.5) * 0.4, pick(r, [0xb8a498, 0xa8b0ba, 0xc0a090]), 1.5 + r() * 0.9);
    // square: tram, car, lamp posts, trees, fountain
    S.put("tram", -6, 0, -176, 0.35); w.collider(-6, 0.5, -176, 13, 2.7, 2.6, { yaw: 0.35, kind: "metal" }); S.put("car_snow", 22, 0, -172, PI / 2 - 0.5, 0x5a7a9a); w.collider(22, 0.1, -172, 4.2, 1, 1.8, { yaw: -0.5, kind: "metal" }); w.collider(22, 1.1, -172, 2.3, 0.4, 1.6, { yaw: -0.5 }); S.put("car_snow", -33, 0, -181, PI / 2 + 0.2, 0xa0604a); w.collider(-33, 0.1, -181, 4.2, 1.2, 1.8, { yaw: 0.2, kind: "metal" });
    for (const [x, z] of [[-26, -174], [6, -184], [34, -178], [-38, -168]]) { S.put("lamp_snow", x, 0, z); w.collider(x, 0, z, 0.22, 5.4, 0.22, { kind: "metal" }); }
    for (let i = 0; i < 9; i++) { const x = -52 + i * 13 + r() * 5, z = -160 - r() * 10; S.put(i % 3 ? "dead_a" : "dead_b", x, 0, z, r() * 6, 0xffffff, 0.8 + r() * 0.3); w.collider(x, 0, z, 0.3, 3.2, 0.3, { kind: "wood" }); } S.put("fountain", 12, 0, -190); w.collider(12, 0, -190, 5.8, 0.7, 5.8); w.collider(12, 0.7, -190, 1.2, 2.2, 1.2);
    for (const [x, z, k] of [[-70, -188, 1.3], [-76, -176, 1], [72, -190, 1.4], [78, -178, 1.1], [-66, -170, 0.8], [67, -172, 0.9]]) S.put("fir", x, 0, z, r() * 6, 0xffffff, k); for (let i = 0; i < 14; i++) S.put("bush_snow", (r() - 0.5) * 130, 0, -141 - r() * 6, r() * 6, 0xffffff, 0.8 + r() * 0.6); S.addTo(w.scene);
    // bait
    for (const k of [2, 6]) { const [x, y, z] = nests[k].at; w.cyl(x, y, z + 0.4, 0.02, 0.02, 1.45, 0x6b5238, { solid: false }); w.ball(x, y + 1.52, z + 0.4, 0.14, 0xf0f3f7, { sy: 0.8 }); w.collider(x, y + 1.4, z + 0.4, 0.26, 0.26, 0.26, { kind: "metal", onHit: () => g.message("Bait. A helmet on a stick", "warn") }); nests[k].user = "bait" as never; }
    const state = new Map<Npc, { s: "hide" | "peek" | "aim"; t: number; nest: Nest; lens: THREE.Mesh }>();
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cx = cv.getContext("2d")!, gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "#fff"); gr.addColorStop(0.12, "rgba(255,255,255,.95)"); gr.addColorStop(0.35, "rgba(190,220,255,.28)"); gr.addColorStop(1, "rgba(190,220,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128); cx.fillStyle = "rgba(255,255,255,.8)"; cx.fillRect(4, 63, 120, 2); cx.fillRect(63, 4, 2, 120); const tex = new THREE.CanvasTexture(cv);
    let aiming = 0;
    const brain = (n: Npc, G: Game, dt: number) => {
      const s = state.get(n)!; if (n.cond !== "ok" || n.state === "alert" && s.s === "hide" && false) { s.lens.visible = false; return false; } s.t -= dt * (G.phase === "play" ? 1 : 0); const y0 = s.nest.at[1];
      if (s.s === "hide") { n.pose = "cower"; n.hidden = true; n.h.group.visible = false; if (s.t <= 0) { if (aiming >= (G.left > 1 ? 2 : 1) || (G.vars.lull ?? 0) > 0) { s.t = 0.8; return true; } const free = nests.filter(k => !k.user); const pickN = free[Math.floor(Math.random() * free.length)]; s.nest.user = null; s.nest = pickN; pickN.user = n; n.place(pickN.at, Math.atan2(-pickN.at[0], -pickN.at[2])); aiming++; s.s = "peek"; s.t = rand(1.3, 2); n.hidden = false; n.h.group.visible = true; } }
      else { n.pose = "aim"; const g0 = s.lens; if (s.s === "peek") { g0.visible = false; if (s.t <= 0) { s.s = "aim"; s.t = 4.4; } }
        else { const k = 1 - s.t / 4.4; g0.visible = true; n.h.group.updateMatrixWorld(); g0.position.copy(n.h.pts[8]).lerp(n.h.pts[7], 0.35).add(v3(0, 0.12, 0.18)); const f = (0.55 + k * k * 3.6) * (0.85 + Math.sin(G.time * (6 + k * 26)) * 0.15); g0.scale.setScalar(f * (G.scoped ? 0.55 : 2.2)); g0.quaternion.copy(G.cam.quaternion); G.vars.aimed = Math.max(G.vars.aimed ?? 0, k);
          if (s.t <= 0) { G.shootAtPlayer(n.h.pts[7], 0.92, 34); sound.noise(0.5, 1400, 120, 0.35, "lowpass", 0.8, 0.5); s.s = "hide"; s.t = rand(2.5, 5); aiming--; g0.visible = false; } } if (n.state === "alert") { n.state = "calm"; if (s.s === "peek") s.t = Math.min(s.t, 0.4); } }
      n.h.pos.y = y0; return true;
    };
    for (let i = 0; i < 3; i++) { const lens = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); lens.visible = false; w.scene.add(lens); const free = nests.filter(k => !k.user)[i]; const n = g.npc({ role: "target", name: "Sniper", look: { style: "jacket", top: 0xe8edf2, shirt: 0xc8d0d8, pants: 0xdde3ea, hat: "hood", hatColor: 0xeef2f6, skin: SKIN[i], gloves: 0x2a2d30, scarf: 0x5a6470 }, item: "sniper", at: free.at, brain, armed: false, blind: true }); free.user = n; n.hidden = true; n.h.group.visible = false; state.set(n, { s: "hide", t: 3 + i * 3.4, nest: free, lens }); }
    g.vars.counted = 0; w.updaters.push(() => { for (const n of g.targets) { const s = state.get(n)!; if ((n.cond !== "ok" || n.dead) && !(n as unknown as { off?: boolean }).off) { (n as unknown as { off?: boolean }).off = true; if (s.s !== "hide") aiming--; s.lens.visible = false; } } });
    // snowfall
    const N = 1400, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 120; pos[i * 3 + 1] = Math.random() * 45 - 5; pos[i * 3 + 2] = -12 - Math.random() * 180; } const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.8 })); pts.frustumCulled = false; w.scene.add(pts); w.updaters.push(dt => { for (let i = 0; i < N; i++) { pos[i * 3 + 1] -= dt * 2.6; pos[i * 3] += dt * g.wind * 0.8; if (pos[i * 3 + 1] < -5) pos[i * 3 + 1] = 40; if (pos[i * 3] < -60) pos[i * 3] += 120; if (pos[i * 3] > 60) pos[i * 3] -= 120; } sg.attributes.position.needsUpdate = true; });
  },
  update(g, dt) { g.vars.aimed = 0; g.vars.lull = Math.max(0, (g.vars.lull ?? 0) - dt); },
};
export const LEVELS: Level[] = [coldOpen, soiree, rearWindow, bell, train, glint];
