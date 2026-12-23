// Props and the rifle, modelled in Blender (tools/models/harbour.py). One file, loaded the first time a level needs it.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadPeople } from "./body";

interface Model { geo: THREE.BufferGeometry; m: THREE.Matrix4 }
const props = new Map<string, Model>(); let pending: Promise<void> | null = null;
export const matProp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.06 });
export function loadModels() {
  return pending ??= Promise.all([loadPeople(), new GLTFLoader().loadAsync("/models/harbour.glb").then(g => {
    g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) props.set(m.name, { geo: m.geometry, m: m.matrixWorld.clone() }); });
  })]).then(() => undefined).catch(e => { pending = null; throw e; });
}
/** A single copy, for things that move. */
export function modelMesh(name: string, tint?: number) {
  const p = props.get(name)!, mat = tint === undefined ? matProp : matProp.clone(); if (tint !== undefined) mat.color.set(tint);
  const m = new THREE.Mesh(p.geo, mat); m.applyMatrix4(p.m); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return g;
}
/** Many copies of a model drawn in one go. */
export class Stock {
  private at = new Map<string, { m: THREE.Matrix4; c: THREE.Color }[]>();
  put(name: string, x: number, y: number, z: number, yaw = 0, tint = 0xffffff, scale = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(scale, scale, scale));
    (this.at.get(name) ?? this.at.set(name, []).get(name)!).push({ m: m.multiply(props.get(name)!.m), c: new THREE.Color(tint) });
  }
  addTo(scene: THREE.Scene) {
    for (const [name, list] of this.at) { const i = new THREE.InstancedMesh(props.get(name)!.geo, matProp, list.length); list.forEach((e, k) => { i.setMatrixAt(k, e.m); i.setColorAt(k, e.c); }); i.receiveShadow = true; i.castShadow = !name.startsWith("house"); scene.add(i); }
  }
}
