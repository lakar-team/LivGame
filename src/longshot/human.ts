// A person is 13 joint points. While alive an animation places the points; once hit, a Verlet ragdoll
// (Jakobsen's method, as used in the first Hitman) moves the very same points, so there is never a visible switch.
import * as THREE from "three";
import { Body, DIM } from "./body";
import { Parts, matStd, matStdDouble, v3, clamp, type V3, type Box, type World } from "./kit";

export const HEAD = 0, SHL = 1, SHR = 2, HPL = 3, HPR = 4, ELL = 5, ELR = 6, HAL = 7, HAR = 8, KNL = 9, KNR = 10, FTL = 11, FTR = 12, NP = 13;
const UA = 0.29, FA = 0.27, TH = 0.45, SN = 0.42, SPINE = 0.48;
/** Body proportions. The simple built-in figures and the character models differ a little. */
export interface Dims { UA: number; FA: number; TH: number; SN: number; SPINE: number; SH: number; HP: number; HEAD: number; HK: number; AK: number }
const PLAIN: Dims = { UA, FA, TH, SN, SPINE, SH: 0.19, HP: 0.1, HEAD: 0.215, HK: 1, AK: 1 };

export interface Look {
  skin?: number; hair?: number | null; hairStyle?: "short" | "long" | "bun"; beard?: number; glasses?: boolean;
  hat?: "beanie" | "cap" | "fedora" | "hardhat" | "helmet" | "officer" | "chef" | "beret" | "hood"; hatColor?: number;
  top?: number; style?: "jacket" | "coat" | "shirt" | "vest" | "dress" | "robe"; shirt?: number; tie?: number; pants?: number; shoes?: number; scarf?: number; gloves?: number; armband?: number;
  model?: boolean; face?: "a" | "b" | "c" | "d";      // use the character model, and which of its faces
}
export type Item = "rifle" | "sniper" | "case" | "glass" | "phone" | "cig" | "binoc" | "guitar" | "pistol" | "brush" | "pan" | "radio" | "broom";

/* ---------- body meshes, one per bone ---------- */
const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 12);
const sph = (r: number) => new THREE.SphereGeometry(r, 16, 12);

function buildBody(k: Look) {
  const skin = k.skin ?? 0xe0ac86, top = k.top ?? 0x334455, pants = k.pants ?? 0x2a2d35, shoes = k.shoes ?? 0x17130f, st = k.style ?? "jacket";
  const hand = k.gloves ?? skin, sleeve = st === "vest" ? (k.shirt ?? 0xcfd6dd) : st === "dress" ? skin : top, legCol = st === "dress" ? skin : st === "robe" ? top : pants;
  const chest = new Parts(), pelvis = new Parts(), head = new Parts(), skirt = new Parts();
  chest.at(cap(0.17, 0.15), top, 0, -0.12, 0, 0, 0, 0, 1.08, 1, 0.68);
  chest.at(cap(0.085, 0.2), top, 0, -0.005, 0, 0, 0, Math.PI / 2, 1, 1, 0.92);
  if (st === "jacket" || st === "coat") {
    chest.at(new THREE.BoxGeometry(0.1, 0.26, 0.02), k.shirt ?? 0xe8e8ea, 0, -0.07, 0.112, -0.08);
    for (const s of [-1, 1]) chest.at(new THREE.BoxGeometry(0.05, 0.27, 0.022), top, s * 0.057, -0.08, 0.119, -0.08, 0, s * -0.17);
    if (k.tie !== undefined) chest.at(new THREE.BoxGeometry(0.035, 0.23, 0.012), k.tie, 0, -0.08, 0.126, -0.08);
  }
  if (st === "vest") { chest.at(new THREE.BoxGeometry(0.33, 0.035, 0.245), 0xf4f5e0, 0, -0.17, 0); for (const s of [-1, 1]) chest.at(new THREE.BoxGeometry(0.035, 0.3, 0.245), 0xf4f5e0, s * 0.1, -0.1, 0); }
  if (k.scarf !== undefined) { chest.at(new THREE.TorusGeometry(0.085, 0.042, 8, 14), k.scarf, 0, 0.055, 0.012, Math.PI / 2 - 0.15); chest.at(new THREE.BoxGeometry(0.07, 0.25, 0.03), k.scarf, 0.05, -0.08, 0.135, -0.05, 0, 0.08); }
  pelvis.at(cap(0.145, 0.12), st === "shirt" || st === "vest" ? top : top, 0, 0.1, 0, 0, 0, 0, 1, 1, 0.72);
  pelvis.at(cap(0.135, 0.05), legCol, 0, -0.01, 0, 0, 0, 0, 1.06, 1, 0.8);
  if (st !== "dress" && st !== "robe") pelvis.at(new THREE.CylinderGeometry(0.146, 0.146, 0.035, 14), 0x15110d, 0, 0.055, 0, 0, 0, 0, 1.03, 1, 0.78);
  if (st === "coat") skirt.at(new THREE.CylinderGeometry(0.155, 0.215, 0.48, 16, 1, true), top, 0, -0.17, 0, 0, 0, 0, 1, 1, 0.85);
  if (st === "dress") skirt.at(new THREE.CylinderGeometry(0.14, 0.27, 0.56, 18, 1, true), top, 0, -0.2, 0);
  if (st === "robe") skirt.at(new THREE.CylinderGeometry(0.15, 0.27, 0.86, 18, 1, true), top, 0, -0.36, 0);
  // head
  head.at(new THREE.CylinderGeometry(0.052, 0.062, 0.16, 12), skin, 0, -0.145, -0.012);
  head.at(sph(0.105), skin, 0, 0.012, 0, 0, 0, 0, 0.93, 1.14, 1.03);
  head.at(sph(0.07), skin, 0, -0.06, 0.028, 0, 0, 0, 0.98, 0.82, 1);
  head.at(new THREE.ConeGeometry(0.019, 0.05, 6), skin, 0, -0.005, 0.112, 0.45);
  for (const s of [-1, 1]) {
    head.at(sph(0.0165), 0xf6f6f2, s * 0.037, 0.022, 0.092); head.at(sph(0.0092), 0x1d1a18, s * 0.037, 0.021, 0.1045);
    head.at(new THREE.BoxGeometry(0.036, 0.008, 0.012), k.hair ?? 0x5a4636, s * 0.037, 0.05, 0.1, 0, 0, s * -0.1);
    head.at(sph(0.022), skin, s * 0.099, 0, -0.005, 0, 0, 0, 0.5, 1, 0.8);
  }
  head.at(new THREE.BoxGeometry(0.046, 0.007, 0.01), 0x9a5148, 0, -0.058, 0.0935);
  if (k.hair != null) {
    head.at(new THREE.SphereGeometry(0.113, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.53), k.hair, 0, 0.022, -0.012, -0.36, 0, 0, 0.98, 1.12, 1.05);
    if (k.hairStyle === "long") head.at(cap(0.078, 0.12), k.hair, 0, -0.07, -0.062, 0, 0, 0, 1.18, 1, 0.55);
    if (k.hairStyle === "bun") head.at(sph(0.05), k.hair, 0, 0.1, -0.085);
  }
  if (k.beard !== undefined) head.at(sph(0.073), k.beard, 0, -0.072, 0.034, 0, 0, 0, 1.03, 0.78, 0.98);
  if (k.glasses) { for (const s of [-1, 1]) { head.at(new THREE.TorusGeometry(0.023, 0.0042, 6, 16), 0x0c0c0e, s * 0.038, 0.021, 0.112); head.at(new THREE.BoxGeometry(0.004, 0.006, 0.11), 0x0c0c0e, s * 0.09, 0.024, 0.055); } head.at(new THREE.BoxGeometry(0.03, 0.005, 0.005), 0x0c0c0e, 0, 0.024, 0.114); }
  // limbs run from 0 down to -length
  const limb = (r1: number, r2: number, len: number, col: number) => { const p = new Parts(); p.at(sph(r1), col, 0, 0, 0); p.at(new THREE.CylinderGeometry(r1, r2, len, 12), col, 0, -len / 2, 0); p.at(sph(r2), col, 0, -len, 0); return p; };
  const ua = limb(0.066, 0.05, UA, sleeve), ual = limb(0.066, 0.05, UA, sleeve);
  if (k.armband !== undefined) ual.at(new THREE.CylinderGeometry(0.067, 0.064, 0.075, 12), k.armband, 0, -0.13, 0);
  const fa = limb(0.049, 0.036, FA - 0.03, sleeve); fa.at(sph(0.043), hand, 0, -FA - 0.02, 0.004, 0, 0, 0, 0.72, 1.25, 0.95); fa.at(cap(0.012, 0.03), hand, 0, -FA, 0.036, 0.6);
  const th = limb(0.085, 0.06, TH, legCol), sn = limb(0.059, 0.043, SN - 0.02, legCol);
  sn.at(cap(0.045, 0.13), shoes, 0, -SN - 0.035, 0.055, Math.PI / 2, 0, 0, 1, 1, 0.85); sn.at(new THREE.CylinderGeometry(0.047, 0.05, 0.09, 10), shoes, 0, -SN + 0.01, 0);
  return { chest, pelvis, head, skirt, ual, ua, fa, th, sn };
}
function buildHat(k: Look): Parts | null {
  if (!k.hat) return null; const p = new Parts(), c = k.hatColor ?? 0x222222;
  const dome = (r: number, f = 0.5) => new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * f);
  switch (k.hat) {
    case "beanie": p.at(dome(0.122, 0.52), c, 0, 0.035, -0.006, -0.14, 0, 0, 0.98, 1.1, 1.04); p.at(new THREE.TorusGeometry(0.113, 0.018, 8, 20), c, 0, 0.05, 0, Math.PI / 2 - 0.14); break;
    case "cap": p.at(dome(0.119, 0.5), c, 0, 0.045, -0.004, 0, 0, 0, 0.98, 0.95, 1.04); p.at(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 16), c, 0, 0.056, 0.12, 0.12, 0, 0, 0.95, 1, 1); break;
    case "fedora": p.at(new THREE.CylinderGeometry(0.095, 0.117, 0.12, 18), c, 0, 0.125, 0); p.at(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 24), c, 0, 0.068, 0, 0.04); p.at(new THREE.CylinderGeometry(0.119, 0.12, 0.03, 18), 0x15110d, 0, 0.088, 0); break;
    case "hardhat": p.at(dome(0.135), c, 0, 0.045, 0); p.at(new THREE.CylinderGeometry(0.155, 0.155, 0.012, 20), c, 0, 0.047, 0.015); p.at(new THREE.BoxGeometry(0.03, 0.03, 0.22), c, 0, 0.165, 0); break;
    case "helmet": p.at(dome(0.142, 0.56), c, 0, 0.026, -0.008, -0.08); p.at(new THREE.TorusGeometry(0.137, 0.009, 6, 20), c, 0, 0.012, 0, Math.PI / 2 - 0.08); break;
    case "officer": p.at(new THREE.CylinderGeometry(0.15, 0.115, 0.07, 20), c, 0, 0.11, 0, 0.1); p.at(new THREE.CylinderGeometry(0.119, 0.119, 0.04, 20), 0x7a1f1f, 0, 0.068, 0); p.at(new THREE.CylinderGeometry(0.08, 0.08, 0.01, 14), 0x0c0c0c, 0, 0.055, 0.1, 0.3); p.at(sph(0.014), 0xe6c04a, 0, 0.1, 0.137); break;
    case "chef": p.at(new THREE.CylinderGeometry(0.115, 0.112, 0.1, 18), c, 0, 0.11, 0); p.at(sph(0.14), c, 0, 0.19, 0, 0, 0, 0, 1, 0.55, 1); break;
    case "beret": p.at(sph(0.14), c, 0.03, 0.085, -0.01, 0, 0, -0.2, 1.05, 0.42, 1.05); p.at(new THREE.TorusGeometry(0.11, 0.012, 6, 18), c, 0, 0.055, 0, Math.PI / 2); p.at(sph(0.013), 0xe6c04a, 0.05, 0.085, 0.115); break;
    case "hood": p.at(new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), c, 0, 0.0, -0.025, -0.6, 0, 0, 0.98, 1.1, 1.05); break;
  }
  return p;
}
function buildItem(i: Item): Parts {
  const p = new Parts(), cyl = (r: number, l: number) => new THREE.CylinderGeometry(r, r, l, 10), box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);
  const H = Math.PI / 2;
  switch (i) {   // two-handed items point along +z from the right hand
    case "rifle": p.at(box(0.045, 0.075, 0.42), 0x1c1e20, 0, 0.02, 0.1); p.at(cyl(0.012, 0.4), 0x111214, 0, 0.03, 0.48, H); p.at(box(0.04, 0.1, 0.22), 0x3b2a1b, 0, -0.01, -0.2); p.at(box(0.03, 0.17, 0.055), 0x111214, 0, -0.09, 0.14, 0.2); break;
    case "sniper": p.at(box(0.045, 0.07, 0.6), 0xd9dde0, 0, 0.02, 0.15); p.at(cyl(0.013, 0.6), 0x22252a, 0, 0.035, 0.72, H); p.at(box(0.04, 0.11, 0.25), 0xd9dde0, 0, -0.01, -0.24); p.at(cyl(0.024, 0.26), 0x111214, 0, 0.1, 0.1, H); break;
    case "case": p.at(box(0.11, 0.32, 0.44), 0xb9c0c7, 0, -0.24, 0.02); p.at(box(0.12, 0.012, 0.45), 0x6d747b, 0, -0.24, 0.02); p.at(box(0.02, 0.05, 0.13), 0x2a2d30, 0, -0.06, 0.02); break;
    case "glass": p.at(new THREE.CylinderGeometry(0.03, 0.022, 0.1, 10), 0xffd98a, 0, 0.02, 0.04); break;
    case "phone": p.at(box(0.02, 0.14, 0.068), 0x15171a, 0, 0.03, 0.03); break;
    case "cig": p.at(cyl(0.0055, 0.07), 0xf5f0e6, 0, -0.03, 0.06, H); p.at(sph(0.008), 0xff7a30, 0, -0.03, 0.097); break;
    case "binoc": for (const s of [-1, 1]) p.at(cyl(0.032, 0.15), 0x17191b, s * 0.036, 0.01, 0.06, H); break;
    case "pistol": p.at(box(0.03, 0.045, 0.2), 0x16181a, 0, 0.02, 0.1); p.at(box(0.03, 0.12, 0.05), 0x16181a, 0, -0.04, 0.02, 0.15); break;
    case "brush": p.at(cyl(0.007, 0.24), 0x9a6a3a, 0, 0, 0.08, H); p.at(cyl(0.011, 0.04), 0x3a7bd5, 0, 0, 0.21, H); break;
    case "pan": p.at(new THREE.CylinderGeometry(0.15, 0.12, 0.05, 18), 0x24272a, 0, 0, 0.32); p.at(cyl(0.012, 0.2), 0x24272a, 0, 0, 0.1, H); break;
    case "radio": p.at(box(0.05, 0.17, 0.05), 0x1c1f22, 0, 0.02, 0.03); p.at(cyl(0.006, 0.18), 0x1c1f22, 0.015, 0.18, 0.03); break;
    case "broom": p.at(cyl(0.013, 1.35), 0xb08850, 0, -0.25, 0.05); p.at(box(0.32, 0.14, 0.05), 0xc9a227, 0, -0.97, 0.05); break;
    case "guitar": p.at(sph(0.17), 0xa8622c, 0, 0, 0.02, 0, 0, 0, 0.36, 1, 1.05); p.at(sph(0.13), 0xa8622c, 0, 0, 0.21, 0, 0, 0, 0.42, 1, 1); p.at(box(0.03, 0.045, 0.5), 0x3b2413, 0.045, 0.01, 0.55); break;
  }
  return p;
}

/* ---------- animation: a pose is hips + spine lean + four end points; elbows and knees come from two-bone IK ---------- */
interface P { h: number; pz: number; lean: number; side: number; hl: number[]; hr: number[]; fl: number[]; fr: number[]; look: number; nod: number; prone: boolean }
export type Pose = "idle" | "walk" | "run" | "smoke" | "phone" | "talk" | "drink" | "guard" | "aim" | "kneelaim" | "sit" | "type" | "rail" | "binoc" | "cower" | "crawl" | "limp" | "hurtarm" | "dance" | "cook" | "guitar" | "clean" | "carry" | "paint" | "radio" | "sweep" | "pray" | "tied";

function pose(n: Pose, t: number, ph: number, seed: number): P {
  const s = Math.sin, br = s(t * 1.7 + seed) * 0.006;
  const p: P = { h: 0.93 + br, pz: 0, lean: 0.03, side: s(t * 0.5 + seed) * 0.02, hl: [0.25, -0.53, 0.05], hr: [-0.25, -0.53, 0.05], fl: [0.12, 0.09, 0.02], fr: [-0.12, 0.09, -0.03], look: s(t * 0.33 + seed * 3) * 0.45, nod: 0, prone: false };
  const stride = (a: number, lift: number) => { p.fl = [0.09, 0.09 + Math.max(0, Math.cos(ph)) * lift, s(ph) * a]; p.fr = [-0.09, 0.09 + Math.max(0, -Math.cos(ph)) * lift, -s(ph) * a]; };
  const up = (period: number, f = 0.35) => { const u = ((t + seed * 5) % period) / period; return u < f ? s(u / f * Math.PI) : 0; };   // hand goes to the mouth now and then
  const mouth = [-0.03, 0.09, 0.17], mix = (a: number[], b: number[], k: number) => a.map((x, i) => x + (b[i] - x) * k);
  const swing = () => { p.hl = [0.25, -0.5, -s(ph) * 0.2]; p.hr = [-0.25, -0.5, s(ph) * 0.2]; };
  switch (n) {
    case "walk": stride(0.31, 0.11); swing(); p.h = 0.915 + Math.abs(Math.cos(ph)) * 0.022; p.lean = 0.06; p.look *= 0.5; break;
    case "carry": stride(0.31, 0.11); swing(); p.hr = [-0.27, -0.52, 0.02]; p.h = 0.915 + Math.abs(Math.cos(ph)) * 0.022; p.side = -0.05; break;
    case "run": stride(0.5, 0.3); p.lean = 0.3; p.h = 0.87 + Math.abs(Math.cos(ph)) * 0.05; p.hl = [0.2, -0.3 + s(ph) * -0.08, 0.12 - s(ph) * 0.26]; p.hr = [-0.2, -0.3 + s(ph) * 0.08, 0.12 + s(ph) * 0.26]; p.look = 0; break;
    case "smoke": p.hr = mix([-0.26, -0.4, 0.16], [-0.04, 0.05, 0.17], up(6)); p.hl = [0.2, -0.47, -0.02]; break;
    case "phone": p.hr = [-0.13, 0.13, 0.05]; p.hl = [0.1, -0.24, 0.22 + s(t * 2.2 + seed) * 0.05]; p.look = s(t * 0.4 + seed) * 0.3; p.nod = 0.1; break;
    case "radio": p.hr = [-0.07, 0.06, 0.2]; p.hl = [0.2, -0.47, 0.04]; p.nod = 0.12; break;
    case "talk": p.hl = [0.18, -0.28 + s(t * 2.7 + seed) * 0.09, 0.27 + s(t * 1.9) * 0.05]; p.hr = [-0.18, -0.3 + s(t * 2.3 + seed * 2) * 0.1, 0.27]; p.nod = s(t * 2.1 + seed) * 0.08; p.look *= 0.35; break;
    case "drink": p.hr = mix([-0.17, -0.23, 0.29], mouth, up(7, 0.3)); p.look *= 0.6; break;
    case "guard": p.hr = [-0.13, -0.36, 0.17]; p.hl = [0.14, -0.2, 0.29]; p.look = s(t * 0.45 + seed * 3) * 0.75; break;
    case "aim": p.hr = [-0.09, -0.02, 0.22]; p.hl = [0.03, 0.02, 0.5]; p.look = 0; p.fl = [0.12, 0.09, 0.2]; p.fr = [-0.12, 0.09, -0.2]; p.lean = 0.1; p.h = 0.9; break;
    case "kneelaim": p.h = 0.5; p.hr = [-0.09, -0.02, 0.22]; p.hl = [0.03, 0.02, 0.5]; p.look = 0; p.fl = [0.13, 0.09, 0.3]; p.fr = [-0.13, 0.07, -0.34]; p.lean = 0.12; break;
    case "sit": case "type": case "guitar": p.h = 0.5; p.fl = [0.14, 0.09, 0.44]; p.fr = [-0.14, 0.09, 0.42]; p.hl = [0.17, -0.38, 0.32]; p.hr = [-0.17, -0.38, 0.32];
      if (n === "type") { p.hl = [0.1, -0.24 + s(t * 13) * 0.012, 0.4]; p.hr = [-0.1, -0.24 + s(t * 11 + 2) * 0.012, 0.4]; p.look *= 0.2; p.nod = 0.12; }
      if (n === "guitar") { p.hr = [-0.1, -0.28 + s(t * 9) * 0.05, 0.2]; p.hl = [0.42, -0.1, 0.24]; p.nod = 0.25; p.side = s(t * 2.2) * 0.05; } break;
    case "rail": p.lean = 0.42; p.pz = -0.12; p.hl = [0.24, -0.34, 0.28]; p.hr = [-0.24, -0.34, 0.28]; p.nod = -0.25; p.fl = [0.12, 0.09, -0.08]; p.fr = [-0.12, 0.09, -0.24]; break;
    case "binoc": p.hl = [0.06, 0.12, 0.2]; p.hr = [-0.06, 0.12, 0.2]; p.look = s(t * 0.35 + seed) * 0.35; break;
    case "cower": p.h = 0.36; p.lean = 0.75; p.hl = [0.09, 0.2, 0.1]; p.hr = [-0.09, 0.2, 0.1]; p.fl = [0.14, 0.09, 0.18]; p.fr = [-0.14, 0.09, 0.1]; p.nod = 0.5; p.look = 0; p.side = s(t * 21) * 0.012; break;
    case "tied": p.h = 0.4; p.lean = 0.12; p.hl = [0.05, -0.4, -0.16]; p.hr = [-0.05, -0.4, -0.16]; p.fl = [0.1, 0.09, -0.36]; p.fr = [-0.1, 0.09, -0.36]; p.nod = 0.3; break;
    case "crawl": p.h = 0.17; p.lean = 1.42; p.prone = true; p.hl = [0.2, 0.3 + s(ph) * 0.13, 0.1]; p.hr = [-0.2, 0.3 - s(ph) * 0.13, 0.1]; p.fl = [0.12, 0.08, -0.72 - s(ph) * 0.12]; p.fr = [-0.12, 0.08, -0.72 + s(ph) * 0.12]; p.nod = -0.7; p.look = 0; break;
    case "limp": stride(0.2, 0.06); p.fr[2] *= 0.4; p.h = 0.84 - Math.max(0, s(ph)) * 0.07; p.lean = 0.32; p.side = -0.16; p.hr = [-0.14, -0.62, 0.12]; p.hl = [0.28, -0.38, 0.1 - s(ph) * 0.12]; p.look = 0; break;
    case "hurtarm": stride(0.4, 0.2); p.lean = 0.28; p.h = 0.87; p.hr = [-0.16, -0.36, 0.17]; p.hl = [-0.1, -0.22, 0.2]; p.look = 0; break;
    case "dance": { const b = t * 4.2 + seed; p.h = 0.88 + Math.abs(s(b)) * 0.045; p.side = s(b * 0.5) * 0.14; p.hl = [0.3, 0.12 + s(b) * 0.16, 0.15]; p.hr = [-0.3, 0.02 - s(b) * 0.2, 0.18]; p.fl[2] = s(b * 0.5) * 0.1; p.fr[2] = -s(b * 0.5) * 0.1; p.look *= 0.4; break; }
    case "cook": p.hr = [-0.15 + s(t * 4) * 0.04, -0.26, 0.3 + Math.cos(t * 4) * 0.04]; p.hl = [0.2, -0.3, 0.26]; p.nod = 0.3; p.look *= 0.3; break;
    case "clean": p.hr = [-0.05 + s(t * 5) * 0.16, -0.3, 0.33]; p.hl = [0.2, -0.32, 0.33]; p.nod = 0.35; p.lean = 0.14; p.look = 0; break;
    case "paint": p.hr = [-0.12 + s(t * 1.7) * 0.14, -0.04 + s(t * 2.3) * 0.12, 0.42]; p.hl = [0.2, -0.28, 0.2]; p.look = 0; break;
    case "sweep": p.hr = [-0.08 + s(t * 2.4) * 0.12, -0.12, 0.3]; p.hl = [0.06 + s(t * 2.4) * 0.16, -0.36, 0.34]; p.nod = 0.3; p.lean = 0.16; p.look = 0; break;
    case "pray": p.hl = [0.02, -0.14, 0.2]; p.hr = [-0.02, -0.14, 0.2]; p.nod = 0.35; p.look = 0; break;
  }
  return p;
}
const _d = v3(), _h = v3();
/** Two-bone IK. Moves `end` within reach and writes the middle joint. */
function ik(a: V3, end: V3, mid: V3, l1: number, l2: number, hint: V3) {
  _d.subVectors(end, a); const L = clamp(_d.length(), Math.abs(l1 - l2) + 0.03, l1 + l2 - 0.004); _d.normalize(); end.copy(a).addScaledVector(_d, L);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _h.copy(hint).addScaledVector(_d, -hint.dot(_d)); if (_h.lengthSq() < 1e-6) _h.set(0, 0, 1); _h.normalize();
  mid.copy(a).addScaledVector(_d, x).addScaledVector(_h, y);
}
const ELB = v3(0, -0.55, -1), KNF = v3(0, 0, 1), KNP = v3(0, -1, 0.1), hintL = v3(), hintR = v3();
function solve(q: P, out: V3[], d: Dims) {
  const cl = Math.cos(q.lean), sl = Math.sin(q.lean), ss = Math.sin(q.side), hip = v3(0, q.h * d.HK, q.pz);
  const up = v3(ss, cl, sl).normalize(), fw = v3(0, -sl, cl), rt = v3(1, 0, 0).addScaledVector(up, -up.x).normalize();
  const sm = hip.clone().addScaledVector(up, d.SPINE), T = (a: number[]) => sm.clone().addScaledVector(rt, a[0] * d.AK).addScaledVector(up, a[1] * (a[1] > 0 ? 1 : d.AK)).addScaledVector(fw, a[2] * (d.AK + 1) / 2);
  out[HPL].copy(hip).addScaledVector(rt, d.HP); out[HPR].copy(hip).addScaledVector(rt, -d.HP);
  out[SHL].copy(sm).addScaledVector(rt, d.SH); out[SHR].copy(sm).addScaledVector(rt, -d.SH);
  out[HEAD].copy(sm).addScaledVector(up, d.HEAD).addScaledVector(fw, 0.02 + Math.max(0, q.nod) * 0.06);
  out[HAL].copy(T(q.hl)); out[HAR].copy(T(q.hr));
  hintL.copy(ELB).setX(0.45); hintR.copy(ELB).setX(-0.45); if (q.prone) { hintL.set(1, 0.3, 0); hintR.set(-1, 0.3, 0); }
  ik(out[SHL], out[HAL], out[ELL], d.UA, d.FA, hintL); ik(out[SHR], out[HAR], out[ELR], d.UA, d.FA, hintR);
  out[FTL].set(q.fl[0], q.fl[1], q.fl[2]); out[FTR].set(q.fr[0], q.fr[1], q.fr[2]);
  ik(out[HPL], out[FTL], out[KNL], d.TH, d.SN, q.prone ? KNP : KNF); ik(out[HPR], out[FTR], out[KNR], d.TH, d.SN, q.prone ? KNP : KNF);
}

/* ---------- ragdoll ---------- */
const R = [0.115, 0.1, 0.1, 0.11, 0.11, 0.05, 0.05, 0.045, 0.045, 0.06, 0.06, 0.07, 0.07];
const IM = [1, 0.55, 0.55, 0.45, 0.45, 1.4, 1.4, 1.8, 1.8, 1, 1, 1.4, 1.4];          // inverse mass: a heavy trunk, light hands
const dist = (a: number, b: number, c: number, d: number, e: number, f: number) => Math.hypot(a - d, b - e, c - f);
// [a, b, min, max]: equal = a bone; a range = a joint limit
type Link = [number, number, number, number];
function links(d: Dims): Link[] {
  const { UA, FA, TH, SN, SPINE, SH, HP } = d, SB = Math.hypot(SPINE, SH - HP), DG = Math.hypot(SPINE, SH + HP), HS = dist(0, d.HEAD, 0.02, SH, 0, 0), AR = UA + FA, NK = d.HEAD + SPINE;
  return [
    [SHL, SHR, SH * 2, SH * 2], [HPL, HPR, HP * 2, HP * 2], [SHL, HPL, SB, SB], [SHR, HPR, SB, SB], [SHL, HPR, DG, DG], [SHR, HPL, DG, DG],
    [HEAD, SHL, HS, HS], [HEAD, SHR, HS, HS], [HEAD, HPL, NK * 0.863, NK * 1.065], [HEAD, HPR, NK * 0.863, NK * 1.065],
    [SHL, ELL, UA, UA], [ELL, HAL, FA, FA], [SHR, ELR, UA, UA], [ELR, HAR, FA, FA], [HPL, KNL, TH, TH], [KNL, FTL, SN, SN], [HPR, KNR, TH, TH], [KNR, FTR, SN, SN],
    [SHL, HAL, AR * 0.3, 1], [SHR, HAR, AR * 0.3, 1], [HPL, FTL, 0.33, 2], [HPR, FTR, 0.33, 2], [KNL, KNR, 0.13, 0.85], [FTL, FTR, 0.12, 1.3],
    [SHL, KNL, 0.42, 2], [SHR, KNR, 0.42, 2], [SHL, KNR, 0.42, 2], [SHR, KNL, 0.42, 2], [HEAD, HAL, 0.15, 2], [HEAD, HAR, 0.15, 2], [HPL, HAL, 0.13, 2], [HPR, HAR, 0.13, 2], [ELL, ELR, 0.24, 2],
  ];
}
const L_PLAIN = links(PLAIN), L_MODEL = links(DIM);
export class Ragdoll {
  prev: V3[]; still = 0; asleep = false; time = 0; private acc = 0; private near: Box[] = [];
  constructor(public p: V3[], vel: V3, private links: Link[] = L_PLAIN) { this.prev = p.map(x => x.clone().addScaledVector(vel, -1 / 120)); }
  /** Push a point, in metres per second. */
  kick(i: number, v: V3, k = 1) { this.prev[i].addScaledVector(v, -k / 120); this.asleep = false; this.still = 0; }
  update(dt: number, w: World) {
    this.time += dt; if (this.asleep) return; this.acc = Math.min(this.acc + dt, 0.06);
    const c = this.p[HPL]; this.near = w.boxes.filter(b => !b.dead && !b.noBody && Math.hypot(b.x - c.x, b.z - c.z) < Math.hypot(b.hx, b.hz) + 2 && Math.abs(b.y - c.y) < b.hy + 2.6);
    while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.step(1 / 120, w); }
  }
  private step(h: number, w: World) {
    const { p, prev } = this; let mv = 0;
    for (let i = 0; i < NP; i++) {
      const a = p[i], b = prev[i]; let vx = a.x - b.x, vy = a.y - b.y, vz = a.z - b.z; mv += vx * vx + vy * vy + vz * vz;
      const wet = w.water !== null && a.y < w.water, d = wet ? 0.94 : 0.9985; vx *= d; vy *= d; vz *= d; b.copy(a);
      a.x += vx; a.y += vy + (wet ? 1.5 : -9.81) * h * h; a.z += vz;
    }
    for (let k = 0; k < 10; k++) {
      for (const [i, j, lo, hi] of this.links) {
        const a = p[i], b = p[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, t = L < lo ? lo : L > hi ? hi : L; if (t === L) continue;
        const f = (L - t) / L / (IM[i] + IM[j]), fa = f * IM[i], fb = f * IM[j];
        a.x += dx * fa; a.y += dy * fa; a.z += dz * fa; b.x -= dx * fb; b.y -= dy * fb; b.z -= dz * fb;
      }
      if (k % 3 === 0) this.bends();
      if (k > 5) for (let i = 0; i < NP; i++) this.collide(i, w, h, k === 9);
    }
    if (mv < 2.2e-5) { this.still += h; if (this.still > 0.7) this.asleep = true; } else this.still = 0;
  }
  /** Knees only bend forwards and elbows only backwards, judged from the way the trunk faces. */
  private bends() {
    const p = this.p, fw = facing(p, _f); 
    for (const [a, m, e, s] of [[HPL, KNL, FTL, 1], [HPR, KNR, FTR, 1], [SHL, ELL, HAL, -1], [SHR, ELR, HAR, -1]]) {
      const mx = p[m].x - (p[a].x + p[e].x) / 2, my = p[m].y - (p[a].y + p[e].y) / 2, mz = p[m].z - (p[a].z + p[e].z) / 2, d = (mx * fw.x + my * fw.y + mz * fw.z) * s;
      if (d < 0) { const k = -d * s * 0.5; p[m].addScaledVector(fw, k); p[a].addScaledVector(fw, -k * 0.3); p[e].addScaledVector(fw, -k * 0.6); }
    }
  }
  private rub(i: number, nx: number, ny: number, nz: number, vx: number, vy: number, h: number) {      // friction and a dead bounce against a surface
    const a = this.p[i], b = this.prev[i]; let dx = a.x - b.x - vx * h, dy = a.y - b.y - vy * h, dz = a.z - b.z; const n = dx * nx + dy * ny + dz * nz;
    dx -= n * nx; dy -= n * ny; dz -= n * nz; const f = 0.62; b.set(a.x - vx * h - dx * f, a.y - vy * h - dy * f, a.z - dz * f);
  }
  private collide(i: number, w: World, h: number, last: boolean) {
    const a = this.p[i], r = R[i];
    if (w.water === null && a.y < w.groundY + r) { a.y = w.groundY + r; if (last) this.rub(i, 0, 1, 0, 0, 0, h); }
    for (const k of this.near) {
      const wx = a.x - k.x, wz = a.z - k.z, x = wx * k.c - wz * k.s, y = a.y - k.y, z = wx * k.s + wz * k.c, ex = k.hx + r - Math.abs(x), ey = k.hy + r - Math.abs(y), ez = k.hz + r - Math.abs(z);
      if (ex <= 0 || ey <= 0 || ez <= 0) continue;
      const wasAbove = this.prev[i].y > k.y + k.hy + r * 0.2;
      let nx = 0, ny = 0, nz = 0;
      if ((ey <= ex && ey <= ez) || (wasAbove && ey < 0.35)) { ny = Math.sign(y) || 1; if (wasAbove) ny = 1; a.y = k.y + ny * (k.hy + r); }
      else if (ex < ez) { const s = Math.sign(x) || 1; nx = s * k.c; nz = -s * k.s; a.x += nx * ex; a.z += nz * ex; }
      else { const s = Math.sign(z) || 1; nx = s * k.s; nz = s * k.c; a.x += nx * ez; a.z += nz * ez; }
      if (last) this.rub(i, nx, ny, nz, k.vx, k.vy, h);
    }
  }
}
const _f = v3(), _u = v3(), _r = v3();
export function facing(p: V3[], out: V3) { _r.subVectors(p[SHL], p[SHR]); _u.addVectors(p[SHL], p[SHR]).sub(p[HPL]).sub(p[HPR]); return out.crossVectors(_r, _u).normalize(); }

/* ---------- the drawable person ---------- */
export type Zone = "head" | "chest" | "gut" | "arm" | "leg";
const CAPS: [Zone, number, number, number][] = [["arm", SHL, ELL, 0.06], ["arm", SHR, ELR, 0.06], ["arm", ELL, HAL, 0.05], ["arm", ELR, HAR, 0.05], ["leg", HPL, KNL, 0.085], ["leg", HPR, KNR, 0.085], ["leg", KNL, FTL, 0.062], ["leg", KNR, FTR, 0.062]];

function segSeg(p1: V3, q1: V3, p2: V3, q2: V3): [number, number] {   // squared distance, and where along p1→q1
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z, d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z, rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz, c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b;
  if (e < 1e-9) { const s = clamp(-c / (a || 1), 0, 1), x = rx + d1x * s, y = ry + d1y * s, z = rz + d1z * s; return [x * x + y * y + z * z, s]; }   // the second segment is a point (a head)
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = e > 1e-9 ? (b * s + f) / e : 0;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  const x = rx + d1x * s - d2x * t, y = ry + d1y * s - d2y * t, z = rz + d1z * s - d2z * t; return [x * x + y * y + z * z, s];
}
const X = v3(), Y = v3(), Z = v3(), O = v3(), M1 = v3(), M2 = v3(), M3 = v3();

export class Human {
  pts = Array.from({ length: NP }, () => v3()); private loc = Array.from({ length: NP }, () => v3()); private tgt = Array.from({ length: NP }, () => v3());
  group = new THREE.Group(); pos = v3(); yaw = 0; phase = 0; t = 0; seed = Math.random() * 6; rag: Ragdoll | null = null;
  item: THREE.Mesh | null = null; itemKind: Item | null = null; hat: THREE.Mesh | null = null; lookAt: number | null = null; ease = 11; private lookYaw = 0; private nod = 0; private fresh = true;
  private m: Record<string, THREE.Mesh> = {}; flinch = 0; private flinchDir = v3();
  body: Body | null = null; private dims: Dims = PLAIN;
  constructor(public look: Look, scene: THREE.Scene, item?: Item) {
    if (look.model) {
      const b = this.body = new Body(look); this.dims = DIM; this.group.add(b.mesh);
      const g = b.hat ?? (look.hat ? buildHat(look)?.geometry() : null); if (g) { const x = this.m.hat = this.hat = new THREE.Mesh(g, matStdDouble); x.matrixAutoUpdate = false; x.castShadow = x.receiveShadow = true; x.frustumCulled = false; this.group.add(x); }
      if (item) this.hold(item); scene.add(this.group); return;
    }
    const b = buildBody(look), mk = (n: string, p: Parts, dbl = false) => { if (p.empty) return; const x = new THREE.Mesh(p.geometry(), dbl ? matStdDouble : matStd); x.matrixAutoUpdate = false; x.castShadow = true; x.receiveShadow = true; x.frustumCulled = false; this.m[n] = x; this.group.add(x); };
    mk("chest", b.chest); mk("pelvis", b.pelvis); mk("head", b.head); mk("skirt", b.skirt, true);
    mk("ual", b.ual); mk("uar", b.ua); mk("fal", b.fa); mk("far", b.fa); mk("thl", b.th); mk("thr", b.th); mk("snl", b.sn); mk("snr", b.sn);
    const h = buildHat(look); if (h) { mk("hat", h, look.hat === "hood"); this.hat = this.m.hat; }
    if (item) this.hold(item); scene.add(this.group);
  }
  hold(i: Item | null) {
    if (this.item) { this.group.remove(this.item); this.item = null; } this.itemKind = i; if (!i) return;
    const x = new THREE.Mesh(buildItem(i).geometry(), matStd); x.matrixAutoUpdate = false; x.castShadow = true; x.frustumCulled = false; this.item = x; this.group.add(x);
  }
  /** Detach the hat or held item and hand it over (it becomes a loose object). */
  take(what: "hat" | "item"): THREE.Mesh | null { const x = what === "hat" ? this.hat : this.item; if (!x) return null; if (what === "hat") this.hat = null; else { this.item = null; this.itemKind = null; } this.group.remove(x); return x; }

  animate(dt: number, name: Pose, speed: number) {
    this.t += dt; this.phase += dt * (name === "run" || name === "hurtarm" ? 2.6 + speed * 1.5 : name === "crawl" ? 5 : 1.2 + speed * 3.6);
    const q = pose(name, this.t, this.phase, this.seed); solve(q, this.tgt, this.dims);
    const k = this.fresh ? 1 : 1 - Math.exp(-this.ease * dt); this.fresh = false; const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.lookYaw += ((this.lookAt ?? q.look) - this.lookYaw) * (1 - Math.exp(-6 * dt)); this.nod += (q.nod - this.nod) * (1 - Math.exp(-6 * dt)); this.flinch = Math.max(0, this.flinch - dt * 2.4);
    for (let i = 0; i < NP; i++) {
      const l = this.loc[i].lerp(this.tgt[i], k); this.pts[i].set(this.pos.x + l.x * c + l.z * s, this.pos.y + l.y, this.pos.z - l.x * s + l.z * c);
      if (this.flinch > 0) this.pts[i].addScaledVector(this.flinchDir, this.flinch * this.flinch * 0.16 * clamp(l.y - 0.5, 0, 1.2));
    }
  }
  hitReact(dir: V3) { this.flinch = 1; this.flinchDir.copy(dir); }
  goLimp(vel: V3) { if (!this.rag) this.rag = new Ragdoll(this.pts, vel, this.body ? L_MODEL : L_PLAIN); return this.rag; }
  /** From the ragdoll back to animation, wherever the body ended up. */
  recover(floor: number) {
    const p = this.pts; M1.addVectors(p[HPL], p[HPR]).multiplyScalar(0.5); M2.addVectors(p[SHL], p[SHR]).multiplyScalar(0.5);
    this.yaw = Math.atan2(M2.x - M1.x, M2.z - M1.z); this.pos.set(M1.x, floor, M1.z); this.rag = null; const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    for (let i = 0; i < NP; i++) { const x = p[i].x - this.pos.x, z = p[i].z - this.pos.z; this.loc[i].set(x * c - z * s, p[i].y - floor, x * s + z * c); } this.ease = 3.2;
  }
  private set(n: string, o: V3, y: V3, zHint: V3) {
    const m = this.m[n]; if (!m) return; Y.copy(y).normalize(); X.crossVectors(Y, zHint); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y);
    m.matrix.makeBasis(X, Y, Z).setPosition(o); m.matrixWorldNeedsUpdate = true;
  }
  private frontF = v3(); private yv = v3(); private hd = v3();
  draw() {
    const p = this.pts, fw = facing(p, this.frontF), sm = M1.addVectors(p[SHL], p[SHR]).multiplyScalar(0.5), hm = M2.addVectors(p[HPL], p[HPR]).multiplyScalar(0.5), up = this.yv.subVectors(sm, hm).normalize();
    this.set("chest", sm, up, fw);
    const pf = M3.subVectors(p[HPL], p[HPR]).cross(up); this.set("pelvis", hm, up, pf);
    if (this.m.skirt) { const kn = O.addVectors(p[KNL], p[KNR]).multiplyScalar(0.5); this.set("skirt", hm, X.subVectors(hm, kn).clone().normalize().multiplyScalar(2).add(up), pf.clone()); }
    const hu = this.hd.subVectors(p[HEAD], sm).normalize(), hf = fw.clone(); if (!this.rag) { hf.applyAxisAngle(hu, this.lookYaw); X.crossVectors(hu, hf).normalize(); hu.applyAxisAngle(X, this.nod); }
    this.set("head", p[HEAD], hu, hf); if (this.hat) this.set("hat", p[HEAD], hu, hf);
    this.body?.pose(p, M1.addVectors(p[SHL], p[SHR]).multiplyScalar(0.5), hm, up, fw, M3.subVectors(p[HPL], p[HPR]).cross(up), hu, hf, !!this.rag);
    const L = (n: string, a: number, b: number, hint: V3) => this.set(n, p[a], O.subVectors(p[a], p[b]), hint);
    L("ual", SHL, ELL, fw); L("uar", SHR, ELR, fw); L("fal", ELL, HAL, fw); L("far", ELR, HAR, fw); L("thl", HPL, KNL, fw); L("thr", HPR, KNR, fw); L("snl", KNL, FTL, fw); L("snr", KNR, FTR, fw);
    if (this.item) {
      const two = this.itemKind === "rifle" || this.itemKind === "sniper" || this.itemKind === "guitar", z = two ? O.subVectors(p[HAL], p[HAR]).normalize().clone() : fw, y = this.itemKind === "case" || this.itemKind === "broom" ? Y.set(0, 1, 0).clone() : up.clone();
      X.crossVectors(y, z).normalize(); Y.crossVectors(z, X).normalize(); Z.crossVectors(X, Y); this.item.matrix.makeBasis(X, Y, Z).setPosition(p[HAR]); this.item.matrixWorldNeedsUpdate = true;
    }
  }
  headPos(out: V3) { return out.copy(this.pts[HEAD]); }
  centre(out: V3) { const p = this.pts; return out.copy(p[SHL]).add(p[SHR]).add(p[HPL]).add(p[HPR]).multiplyScalar(0.25); }
  /** Which part of the body the segment hits first. */
  hit(a: V3, b: V3): { t: number; zone: Zone; i: number } | null {
    const p = this.pts; const cx = (p[SHL].x + p[HPR].x) / 2, cy = (p[SHL].y + p[HPR].y) / 2, cz = (p[SHL].z + p[HPR].z) / 2; O.set(cx, cy, cz); if (segSeg(a, b, O, O)[0] > 1.7) return null;
    let best: { t: number; zone: Zone; i: number } | null = null; const len = a.distanceTo(b) || 1;
    const test = (zone: Zone, u: V3, v: V3, r: number, i: number) => { const [d2, s] = segSeg(a, b, u, v); if (d2 < r * r) { const t = s - Math.sqrt(r * r - d2) / len; if (!best || t < best.t) best = { t: clamp(t, 0, 1), zone, i }; } };
    test("head", p[HEAD], p[HEAD], 0.128, HEAD);
    const sm = M1.addVectors(p[SHL], p[SHR]).multiplyScalar(0.5), hm = M2.addVectors(p[HPL], p[HPR]).multiplyScalar(0.5), mid = M3.addVectors(sm, hm).multiplyScalar(0.5);
    test("chest", sm, mid, 0.165, SHL); test("gut", mid, hm, 0.155, HPL); for (const [z, i, j, r] of CAPS) test(z, p[i], p[j], r, j);
    return best;
  }
}
