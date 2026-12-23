// Scenery and held items, modelled in Blender (tools/models/props.py). One file per pack, fetched the first time a level needs it.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadPeople } from "./body";
import { matGlow } from "./kit";

export type Pack = "harbour" | "town" | "home" | "abbey" | "rail" | "ruins";
interface Model { geo: THREE.BufferGeometry; m: THREE.Matrix4 }
const props = new Map<string, Model>(), pending = new Map<string, Promise<unknown>>();
export const matProp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.06 });
const once = (key: string, get: () => Promise<unknown>) => pending.get(key) ?? pending.set(key, get().catch(e => { pending.delete(key); throw e; })).get(key)!;
export function loadModels(packs: Pack[]) {
  return Promise.all([once("people", loadPeople), ...["common", ...packs].map(n => once(n, () => new GLTFLoader().loadAsync(`/models/${n}.glb`).then(g => {
    g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) props.set(m.name, { geo: m.geometry, m: m.matrixWorld.clone() }); });
  })))]);
}
/** A single copy, for things that move. */
export function modelMesh(name: string, tint?: number) {
  const p = props.get(name)!, mat = tint === undefined ? matProp : matProp.clone(); if (tint !== undefined) mat.color.set(tint);
  const m = new THREE.Mesh(p.geo, mat); m.applyMatrix4(p.m); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return g;
}
const baked = new Map<string, THREE.BufferGeometry>();
/** A model's geometry in metres, for things that set their own matrix. Undefined if there is no such model. */
export function modelGeometry(name: string) {
  const p = props.get(name); if (!p) return undefined; let g = baked.get(name);
  if (!g) { g = new THREE.BufferGeometry(); g.setIndex(p.geo.index); for (const k of ["position", "normal", "color"]) { const a = p.geo.attributes[k], f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, 3)); } g.applyMatrix4(p.m); baked.set(name, g); }
  return g.clone();
}
/** Many copies of a model drawn in one go. */
export class Stock {
  private at = new Map<string, { m: THREE.Matrix4; c: THREE.Color }[]>();
  /** noShadow: these models are far off, so they cast none. */
  constructor(private noShadow = /^(house|peak|foothill|mesa)/) {}
  put(name: string, x: number, y: number, z: number, yaw = 0, tint = 0xffffff, scale: number | [number, number, number] = 1) {
    const s = typeof scale === "number" ? [scale, scale, scale] : scale, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(s[0], s[1], s[2]));
    (this.at.get(name) ?? this.at.set(name, []).get(name)!).push({ m: m.multiply(props.get(name)!.m), c: new THREE.Color(tint) }); return this;
  }
  addTo(scene: THREE.Object3D) {
    for (const [name, list] of this.at) {
      const lit = name.endsWith("_lit"), i = new THREE.InstancedMesh(props.get(name)!.geo, lit ? matGlow : matProp, list.length); list.forEach((e, k) => { i.setMatrixAt(k, e.m); i.setColorAt(k, e.c); });
      i.receiveShadow = !lit; i.castShadow = !lit && !this.noShadow.test(name); scene.add(i);
    }
  }
}
