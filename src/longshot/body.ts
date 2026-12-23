// People made from real character models (Quaternius, CC0; see tools/models/people.py).
// The parts are dressed and coloured from a Look, merged into one skinned mesh, and posed straight from the 13 joint points,
// so animation, wounds and ragdoll all drive the same model.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { matStd, v3, type V3 } from "./kit";
import type { Look } from "./human";

const B = { hips: 0, belly: 1, chest: 2, head: 3, uaL: 4, faL: 5, haL: 6, uaR: 7, faR: 8, haR: 9, thL: 10, snL: 11, ftL: 12, thR: 13, snR: 14, ftR: 15 } as const, NB = 16;
/** Sizes measured from the model, in metres. */
export const DIM = { UA: 0.173, FA: 0.3, TH: 0.411, SN: 0.424, SPINE: 0.445, SH: 0.145, HP: 0.115, HEAD: 0.263, HK: 0.985, AK: 0.86 };
const HC = v3(0, 1.625, 0.05), WRIST = 0.222;      // middle of the skull; elbow to wrist
const BIND: Record<keyof typeof B, V3> = {
  hips: v3(0, 0.917, 0.043), belly: v3(0, 1.12, 0.05), chest: v3(0, 1.362, 0.057), head: HC,
  uaL: v3(0.145, 1.362, 0.057), faL: v3(0.318, 1.362, 0.053), haL: v3(0.539, 1.362, 0.081), uaR: v3(-0.145, 1.362, 0.057), faR: v3(-0.318, 1.362, 0.053), haR: v3(-0.539, 1.362, 0.081),
  thL: v3(0.115, 0.917, 0.043), snL: v3(0.115, 0.508, 0.083), ftL: v3(0.115, 0.085, 0.065), thR: v3(-0.115, 0.917, 0.043), snR: v3(-0.115, 0.508, 0.083), ftR: v3(-0.115, 0.085, 0.065),
};
const INV = Object.values(BIND).map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
interface Part { pos: Float32Array; nor: Float32Array; bone: Uint8Array; wgt: Float32Array; idx: ArrayLike<number>; role: string }
let parts: Map<string, Part[]> | null = null, pending: Promise<void> | null = null;
export const peopleReady = () => !!parts;
export function loadPeople() {
  return pending ??= new GLTFLoader().loadAsync("/models/people.glb").then(g => {
    const out = new Map<string, Part[]>(); g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const a = m.geometry.attributes, n = a.position.count, name = parentName(m), map = m.skeleton.bones.map(b => B[b.name as keyof typeof B] ?? 0);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), bone = new Uint8Array(n * 4), wgt = new Float32Array(n * 4), p = v3(), N = v3(), T = new THREE.Matrix4(), R = new THREE.Matrix3();
      T.multiplyMatrices(m.skeleton.bones[0].matrixWorld, m.skeleton.boneInverses[0]).multiply(m.bindMatrix); R.getNormalMatrix(T);      // undoes the file's quantisation
      for (let i = 0; i < n; i++) { p.fromBufferAttribute(a.position, i).applyMatrix4(T).toArray(pos, i * 3); N.fromBufferAttribute(a.normal, i).applyMatrix3(R).normalize().toArray(nor, i * 3); for (let k = 0; k < 4; k++) { bone[i * 4 + k] = map[a.skinIndex.getComponent(i, k)]; wgt[i * 4 + k] = a.skinWeight.getComponent(i, k); } }
      (out.get(name) ?? out.set(name, []).get(name)!).push({ pos, nor, bone, wgt, idx: m.geometry.index!.array, role: (m.material as THREE.Material).name });
    });
    parts = out;
  }).catch(e => { pending = null; throw e; });
}
const parentName = (m: THREE.Object3D) => { for (let o: THREE.Object3D | null = m; o; o = o.parent) if (/^(body|legs|feet|head|hair|beard|hat|coat)_/.test(o.name)) return o.name.replace(/_\d+$/, ""); return m.name; };

const darker = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
function merge(list: Part[], color: (role: string) => THREE.Color, from?: V3, extra?: THREE.BufferGeometry[]) {
  let n = 0, m = 0; for (const p of list) { n += p.pos.length / 3; m += p.idx.length; } const ex = extra?.map(g => g.index ? g : g) ?? []; for (const g of ex) { n += g.attributes.position.count; m += g.index!.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), ix = new Uint32Array(m); let o = 0, q = 0;
  for (const p of list) { const k = p.pos.length / 3, c = color(p.role); pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); si.set(p.bone, o * 4); sw.set(p.wgt, o * 4); for (let i = 0; i < k; i++) c.toArray(col, (o + i) * 3); for (let i = 0; i < p.idx.length; i++) ix[q++] = p.idx[i] + o; o += k; }
  const black = new THREE.Color(0x0c0c0e); for (const g of ex) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < k; i++) { black.toArray(col, (o + i) * 3); si[(o + i) * 4] = B.head; sw[(o + i) * 4] = 1; } for (let i = 0; i < g.index!.count; i++) ix[q++] = g.index!.getX(i) + o; o += k; }
  if (from) for (let i = 0; i < n; i++) { pos[i * 3] -= from.x; pos[i * 3 + 1] -= from.y; pos[i * 3 + 2] -= from.z; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); if (!from) { g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4)); } g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
function glasses() {
  const out: THREE.BufferGeometry[] = [], y = 1.614, z = 0.155; for (const s of [-1, 1]) { out.push(new THREE.BoxGeometry(0.05, 0.03, 0.008).translate(s * 0.034, y, z), new THREE.BoxGeometry(0.004, 0.008, 0.1).translate(s * 0.078, y + 0.006, z - 0.05)); } out.push(new THREE.BoxGeometry(0.03, 0.006, 0.006).translate(0, y + 0.006, z)); return out;
}

const X = v3(), Y = v3(), Z = v3(), D = v3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QF = new THREE.Quaternion(), UP = v3(0, 1, 0);
const basis = (y: V3, zHint: V3, out: THREE.Quaternion) => { Y.copy(y).normalize(); X.crossVectors(Y, zHint); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
const dir = (a: keyof typeof B, b: keyof typeof B) => v3().subVectors(BIND[b], BIND[a]).normalize();
const ARM = { L: v3(1, 0, 0), R: v3(-1, 0, 0) }, THD = dir("thL", "snL"), SND = dir("snL", "ftL");

export class Body {
  mesh: THREE.SkinnedMesh; private bones = INV.map(() => new THREE.Bone()); private q = Array.from({ length: NB }, () => new THREE.Quaternion()); hat: THREE.BufferGeometry | null = null;
  constructor(k: Look) {
    const get = (n: string) => parts!.get(n) ?? [], st = k.style ?? "jacket", top = k.top ?? 0x334455, shirt = k.shirt ?? 0xe8e8ea, pants = k.pants ?? 0x2a2d35, skin = k.skin ?? 0xe0ac86, hair = k.hair ?? k.beard ?? 0x3b2618, work = st === "vest";
    const c: Record<string, THREE.Color> = { top: new THREE.Color(top), shirt: new THREE.Color(shirt), tie: new THREE.Color(k.tie ?? shirt), pants: new THREE.Color(pants), pants2: darker(pants, 0.72), shoes: new THREE.Color(k.shoes ?? 0x1c1815), sole: new THREE.Color(0x55524d), skin: new THREE.Color(skin), skin2: darker(skin, 0.86), hand: new THREE.Color(k.gloves ?? skin), brow: darker(hair, 0.8), eye: new THREE.Color(0x17120f), hair: new THREE.Color(hair), stripe: new THREE.Color(0xf6e24a), hat: new THREE.Color(k.hatColor ?? 0x222222) };
    const face = k.face ?? (k.beard !== undefined ? "c" : "a"), covered = k.hat === "beanie" || k.hat === "hardhat" || k.hat === "hood" || k.hat === "helmet";
    const list = [...get(work ? "body_vest" : st === "shirt" ? "body_shirt" : "body_suit"), ...get(work ? "legs_work" : st === "shirt" ? "legs_jeans" : "legs_suit"), ...get(work ? "feet_boot" : "feet_shoe"), ...get("head_" + face), ...(k.beard !== undefined ? get(face === "d" ? "beard_d" : "beard_c") : []), ...(st === "coat" ? get("coat_tails") : []), ...(k.hair != null && !covered && face !== "d" ? get("hair_" + face) : [])];
    this.mesh = new THREE.SkinnedMesh(merge(list, r => c[r] ?? c.top, undefined, k.glasses ? glasses() : undefined), st === "coat" ? matCoat : matSkin); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.bind(new THREE.Skeleton(this.bones, INV), new THREE.Matrix4());
    const h = parts!.get("hat_" + k.hat); if (h) this.hat = merge(h, () => c.hat, HC);
  }
  private put(i: number, p: V3) { this.bones[i].matrixWorld.makeRotationFromQuaternion(this.q[i]).setPosition(p); }
  /** Turn bone i as little as possible from its parent so that it points from a to b. This keeps sleeves and trousers from twisting. */
  private swing(i: number, parent: number, rest: V3, a: V3, b: V3) { D.subVectors(b, a).normalize().applyQuaternion(Q.copy(this.q[parent]).invert()); this.q[i].copy(this.q[parent]).multiply(Q2.setFromUnitVectors(rest, D)); this.put(i, a); }
  pose(p: V3[], sm: V3, hm: V3, up: V3, front: V3, pelvisFront: V3, headUp: V3, headFront: V3, limp: boolean) {
    const q = this.q; basis(up, front, q[B.chest]); this.put(B.chest, sm); basis(up, pelvisFront, q[B.hips]); this.put(B.hips, hm); q[B.belly].copy(q[B.hips]).slerp(q[B.chest], 0.5); this.put(B.belly, T1.copy(hm).lerp(sm, 0.456)); basis(headUp, headFront, q[B.head]); this.put(B.head, p[0]);
    const flat = !limp && up.y > 0.55; if (flat) basis(UP, pelvisFront, QF);
    for (const s of ["L", "R"] as const) {
      const l = s === "L", sh = p[l ? 1 : 2], el = p[l ? 5 : 6], ha = p[l ? 7 : 8], hp = p[l ? 3 : 4], kn = p[l ? 9 : 10], ft = p[l ? 11 : 12], ua = l ? B.uaL : B.uaR, th = l ? B.thL : B.thR;
      this.swing(ua, B.chest, ARM[s], sh, el); this.swing(ua + 1, ua, ARM[s], el, ha); q[ua + 2].copy(q[ua + 1]); T1.subVectors(ha, el).normalize(); this.put(ua + 2, T1.multiplyScalar(WRIST).add(el));
      this.swing(th, B.hips, THD, hp, kn); this.swing(th + 1, th, SND, kn, ft); q[th + 2].copy(q[th + 1]); if (flat) q[th + 2].slerp(QF, 0.75); this.put(th + 2, ft);
    }
  }
}
const T1 = v3(); const matSkin = matStd.clone(), matCoat = matStd.clone(); matCoat.side = THREE.DoubleSide;
