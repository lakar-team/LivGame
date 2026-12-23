// World-building kit: merged vertex-coloured geometry, box colliders, particles, sky.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = THREE.Vector3;
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Small seeded generator, so a level looks the same every time. */
export function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Collects primitives and merges them into one vertex-coloured mesh. */
export class Parts {
  private list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number, m?: THREE.Matrix4) {
    let n = g.index ? g.toNonIndexed() : g.clone();
    if (m) n = n.applyMatrix4(m);
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k);
    const c = new THREE.Color(color), count = n.attributes.position.count, arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    n.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    this.list.push(n); return this;
  }
  at(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    return this.add(g, color, new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), v3(sx, sy, sz)));
  }
  get empty() { return this.list.length === 0; }
  geometry() { return mergeGeometries(this.list, false)!; }
}

/** Faint wear on flat colours, so large plain faces don't look like plastic. */
const grain = (m: THREE.MeshStandardMaterial) => {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGrain;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrain = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vGrain;
float gh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float gn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= .84 + .2*gn(vGrain*.55+7.) + .12*gn(vGrain*3.1+3.);");
  };
  return m;
};
export const matStd = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }));
export const matStdDouble = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
export const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

export interface Box {
  x: number; y: number; z: number; hx: number; hy: number; hz: number; c: number; s: number;
  glass?: boolean; vx: number; vy: number; dead?: boolean; noBody?: boolean;
  onHit?: (p: V3, dir: V3) => void; mesh?: THREE.Object3D; kind: "stone" | "metal" | "wood" | "glass" | "snow";
}
export interface SegHit { t: number; nx: number; ny: number; nz: number }

/** Where the segment a→b first enters the box, or null. */
export function segBox(a: V3, b: V3, k: Box): SegHit | null {
  const ax = a.x - k.x, az = a.z - k.z, bx = b.x - k.x, bz = b.z - k.z;
  const p = [ax * k.c - az * k.s, a.y - k.y, ax * k.s + az * k.c], q = [bx * k.c - bz * k.s, b.y - k.y, bx * k.s + bz * k.c], h = [k.hx, k.hy, k.hz];
  let t0 = 0, t1 = 1, ax0 = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-9) { if (Math.abs(p[i]) > h[i]) return null; continue; }
    let u = (-h[i] - p[i]) / d, v = (h[i] - p[i]) / d, s = -1;
    if (u > v) { const w = u; u = v; v = w; s = 1; }
    if (u > t0) { t0 = u; ax0 = i; sg = s; }
    if (v < t1) t1 = v;
    if (t0 > t1) return null;
  }
  if (ax0 < 0) return null;
  const n = [0, 0, 0]; n[ax0] = sg;
  return { t: t0, nx: n[0] * k.c + n[2] * k.s, ny: n[1], nz: -n[0] * k.s + n[2] * k.c };
}

export interface BoxOpt { yaw?: number; solid?: boolean; glow?: boolean; kind?: Box["kind"]; onHit?: Box["onHit"]; noBody?: boolean }

/** A moving part of the level (train, crane load…): its own mesh plus colliders that follow it. */
export class Mover {
  group = new THREE.Group(); boxes: { b: Box; ox: number; oy: number; oz: number }[] = [];
  parts = new Parts(); glow = new Parts(); vx = 0; vy = 0;
  constructor(private w: World, x: number, y: number, z: number) { this.group.position.set(x, y, z); w.scene.add(this.group); }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, o: BoxOpt = {}) {
    (o.glow ? this.glow : this.parts).at(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, o.yaw ?? 0, 0);
    if (o.solid === false) return null;
    return this.solid(x, y, z, w, h, d, o);
  }
  finish() {
    if (!this.parts.empty) { const m = new THREE.Mesh(this.parts.geometry(), matStd); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    if (!this.glow.empty) this.group.add(new THREE.Mesh(this.glow.geometry(), matGlow));
    return this;
  }
  /** A collider with nothing drawn, for parts that are shown by a model. */
  solid(x: number, y: number, z: number, w: number, h: number, d: number, o: BoxOpt = {}) { const p = this.group.position, b = this.w.collider(p.x + x, p.y + y, p.z + z, w, h, d, o); this.boxes.push({ b, ox: x, oy: y + h / 2, oz: z }); return b; }
  move(dt: number) {
    const p = this.group.position; p.x += this.vx * dt; p.y += this.vy * dt;
    for (const { b, ox, oy, oz } of this.boxes) { b.x = p.x + ox; b.y = p.y + oy; b.z = p.z + oz; b.vx = this.vx; b.vy = this.vy; }
  }
}

export class World {
  scene = new THREE.Scene(); boxes: Box[] = []; movers: Mover[] = [];
  /** While true, box, cyl, ball and beam draw nothing and only leave their colliders, because a model shows the thing. */
  ghost = false; private halos: number[] = [];
  parts = new Parts(); glow = new Parts(); water: number | null = null; groundY = 0;
  sun = new THREE.DirectionalLight(0xffffff, 2); hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  updaters: ((dt: number, t: number) => void)[] = [];
  constructor(public lowPower: boolean) { this.scene.add(this.sun, this.sun.target, this.hemi); }

  collider(x: number, y: number, z: number, w: number, h: number, d: number, o: BoxOpt = {}): Box {
    const yaw = o.yaw ?? 0;
    const b: Box = { x, y: y + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), vx: 0, vy: 0, kind: o.kind ?? "stone", onHit: o.onHit, noBody: o.noBody };
    this.boxes.push(b); return b;
  }
  /** Box with its base at y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, o: BoxOpt = {}) {
    if (!this.ghost) (o.glow ? this.glow : this.parts).at(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, o.yaw ?? 0, 0);
    return o.solid === false ? null : this.collider(x, y, z, w, h, d, o);
  }
  cyl(x: number, y: number, z: number, rt: number, rb: number, h: number, color: number, o: BoxOpt & { seg?: number } = {}) {
    if (!this.ghost) (o.glow ? this.glow : this.parts).at(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 14), color, x, y + h / 2, z);
    const r = Math.max(rt, rb) * 0.86;
    return o.solid === false ? null : this.collider(x, y, z, r * 2, h, r * 2, o);
  }
  ball(x: number, y: number, z: number, r: number, color: number, o: { glow?: boolean; sy?: number; sx?: number; ico?: boolean } = {}) {
    if (!this.ghost) (o.glow ? this.glow : this.parts).at(o.ico ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 14, 10), color, x, y, z, 0, 0, 0, o.sx ?? 1, o.sy ?? 1, 1);
  }
  beam(a: [number, number, number], b: [number, number, number], r: number, color: number, glow = false) {
    if (this.ghost) return; const A = v3(...a), B = v3(...b), d = B.clone().sub(A), len = d.length();
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()), v3(1, 1, 1));
    (glow ? this.glow : this.parts).add(new THREE.CylinderGeometry(r, r, len, 6), color, m);
  }
  glass(x: number, y: number, z: number, w: number, h: number, d: number, tint = 0x9fd0ff, opacity = 0.13, onBreak?: (p: V3) => void) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity, roughness: 0.05, metalness: 0.4, depthWrite: false }));
    m.position.set(x, y + h / 2, z); this.scene.add(m);
    const b = this.collider(x, y, z, w, h, d, { kind: "glass" }); b.glass = true; b.mesh = m; b.noBody = true;
    b.onHit = p => { b.dead = true; m.visible = false; onBreak?.(p); };
    return b;
  }
  /** Soft glow around a lamp. */
  halo(x: number, y: number, z: number, size: number, color: number, strength = 0.5) { const c = new THREE.Color(color); this.halos.push(x, y, z, size, c.r * strength, c.g * strength, c.b * strength); }
  private drawHalos() {
    const n = this.halos.length / 7; if (!n) return; const g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedInterleavedBuffer(new Float32Array(this.halos), 7); g.instanceCount = n;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("at", new THREE.InterleavedBufferAttribute(a, 4, 0)); g.setAttribute("tint", new THREE.InterleavedBufferAttribute(a, 3, 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "attribute vec4 at; attribute vec3 tint; varying vec2 u; varying vec3 k; void main(){ u=position.xy; k=tint; vec4 p=modelViewMatrix*vec4(at.xyz,1.); p.xy+=position.xy*at.w; p.z+=at.w*.3; gl_Position=projectionMatrix*p; }", fragmentShader: "varying vec2 u; varying vec3 k; void main(){ float f=max(0.,1.-length(u)); gl_FragColor=vec4(k*f*f,1.); }" }));
    m.frustumCulled = false; m.renderOrder = 5; this.scene.add(m);
  }
  mover(x: number, y: number, z: number) { const m = new Mover(this, x, y, z); this.movers.push(m); return m; }

  /** Distant building with a lit-window texture. Windows are ~3 m cells. */
  private towers = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  tower(x: number, y: number, z: number, w: number, h: number, d: number, wall: string, lit: string, litChance: number, solid = true) {
    const key = wall + lit + litChance;
    let t = this.towers.get(key);
    if (!t) {
      const mk = (em: boolean) => {
        const c = document.createElement("canvas"); c.width = c.height = 512; const q = c.getContext("2d")!, r = seeded(key.length * 77 + 5);
        q.fillStyle = em ? "#000" : wall; q.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
          const on = r() < litChance, a = 0.45 + r() * 0.55;
          q.fillStyle = on ? lit : em ? "#000" : "#1b2530"; q.globalAlpha = on ? a : 1; q.fillRect(i * 64 + 14, j * 64 + 14, 36, 38); q.globalAlpha = 1;
          if (!em) { q.fillStyle = "rgba(255,255,255,.08)"; q.fillRect(i * 64 + 10, j * 64 + 52, 44, 4); }
        }
        const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
      };
      t = { mat: new THREE.MeshStandardMaterial({ map: mk(false), emissiveMap: mk(true), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.9 }), geos: [] };
      this.towers.set(key, t);
    }
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, off = Math.floor(Math.abs(x * 7 + z * 3)) % 8 / 8;
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, wide = f < 2 ? d : w; if (f === 2 || f === 3) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, uv.getX(i) * Math.round(wide / 3) / 8 + off, uv.getY(i) * Math.round(h / 3) / 8 + off); }
    g.translate(x, y + h / 2, z); t.geos.push(g);
    if (solid) this.collider(x, y, z, w, h, d);
  }

  sky(top: number, mid: number, bottom: number, o: { sun?: V3; sunColor?: number; sunSize?: number; stars?: boolean } = {}) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(bottom) }, s: { value: (o.sun ?? v3(0, -1, 0)).clone().normalize() }, sc: { value: new THREE.Color(o.sunColor ?? 0xffffff) }, sz: { value: o.sunSize ?? 0.0004 }, st: { value: o.stars ? 1 : 0 } },
      vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }",
      fragmentShader: `varying vec3 d; uniform vec3 a,b,c,s,sc; uniform float sz,st;
        float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){ vec3 n=normalize(d); vec3 k=n.y>0.?mix(b,a,pow(min(n.y*1.9,1.),.75)):mix(b,c,min(-n.y*5.,1.));
        float g=max(dot(n,s),0.); k+=sc*(smoothstep(1.-sz,1.-sz*.8,g)+pow(g,400.)*.35+pow(g,24.)*.22);
        if(st>.5&&n.y>.02){ vec3 q=floor(n*260.); float r=h(q); vec3 f=fract(n*260.)-.5; if(r>.9965) k+=vec3(.8,.9,1.)*smoothstep(.35,.0,length(f))*fract(r*911.); }
        gl_FragColor=vec4(k,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>

        }`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = -10; this.scene.add(mesh);
  }
  light(o: { sun: number; sunI: number; from: V3; at: V3; sky: number; ground: number; hemiI: number; range?: number; fog?: [number, number, number] }) {
    this.sun.color.set(o.sun); this.sun.intensity = o.sunI; this.sun.target.position.copy(o.at);
    this.sun.position.copy(o.at).addScaledVector(o.from.clone().normalize(), 180);
    this.hemi.color.set(o.sky); this.hemi.groundColor.set(o.ground); this.hemi.intensity = o.hemiI;
    const r = o.range ?? 60, s = this.sun.shadow; this.sun.castShadow = true;
    s.camera.left = -r; s.camera.right = r; s.camera.top = r; s.camera.bottom = -r; s.camera.near = 10; s.camera.far = 420;
    s.mapSize.set(this.lowPower ? 2048 : 4096, this.lowPower ? 2048 : 4096); s.bias = -0.0004; s.normalBias = 0.04;
    if (o.fog) this.scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]);
  }
  /** Lights the scene softly from the sky that has been drawn so far. Call it straight after sky(). */
  skyLight(r: THREE.WebGLRenderer, strength: number) { const g = new THREE.PMREMGenerator(r); this.env = g.fromScene(this.scene, 0.03, 0.1, 100); g.dispose(); this.scene.environment = this.env.texture; this.scene.environmentIntensity = strength; }
  private env: THREE.WebGLRenderTarget | null = null;
  /** Solid block whose top is poured concrete: slabs, stains and joints. */
  concrete(x: number, y: number, z: number, w: number, h: number, d: number, color: number, slab = 6) {
    this.collider(x, y, z, w, h, d); const c = document.createElement("canvas"); c.width = c.height = 1024; const q = c.getContext("2d")!, r = seeded(9); q.fillStyle = "#d8d8d8"; q.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { q.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.09})`; q.fillRect(i * 256, j * 256, 256, 256); }
    for (let i = 0; i < 90; i++) { const a = r() * 1024, b = r() * 1024, s = 12 + r() * 90, g = q.createRadialGradient(a, b, 0, a, b, s), k = r() < 0.65 ? "30,26,22" : "255,250,240"; g.addColorStop(0, `rgba(${k},${0.05 + r() * 0.1})`); g.addColorStop(1, `rgba(${k},0)`); q.fillStyle = g; q.fillRect(a - s, b - s, s * 2, s * 2); }
    for (let i = 0; i < 9000; i++) { q.fillStyle = r() < 0.5 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.08)"; q.fillRect(r() * 1024, r() * 1024, 2, 2); }
    q.strokeStyle = "rgba(20,18,16,.42)"; q.lineWidth = 4; for (let i = 0; i < 4; i++) { q.beginPath(); q.moveTo(i * 256 + 2, 0); q.lineTo(i * 256 + 2, 1024); q.moveTo(0, i * 256 + 2); q.lineTo(1024, i * 256 + 2); q.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.repeat.set(w / slab / 4, d / slab / 4);
    const top = new THREE.MeshStandardMaterial({ color, map: t, roughness: 0.88 }), side = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.62), roughness: 0.95 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]); m.position.set(x, y + h / 2, z); m.receiveShadow = true; this.scene.add(m);
  }
  /** Smooth water that mirrors the sky, with small moving ripples. */
  calmSea(y: number, color: number, z: number) {
    this.water = y; const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const q = c.getContext("2d")!, im = q.createImageData(N, N), r = seeded(3), W = Array.from({ length: 34 }, () => { const a = Math.round((r() - 0.5) * 46), b = 3 + Math.floor(r() * 30); return { a, b, p: r() * 6.28, k: 1 / Math.hypot(a, b) ** 0.8 }; });
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let dx = 0, dy = 0; for (const w of W) { const s = Math.cos((w.a * i + w.b * j) / N * 6.2832 + w.p) * w.k; dx += s * w.a; dy += s * w.b; } const n = v3(-dx * 0.012, -dy * 0.012, 1).normalize(), o = (j * N + i) * 4; im.data[o] = n.x * 127 + 128; im.data[o + 1] = n.y * 127 + 128; im.data[o + 2] = n.z * 127 + 128; im.data[o + 3] = 255; }
    q.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(29, 18); t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1000), new THREE.MeshStandardMaterial({ color, roughness: 0.16, metalness: 0.25, normalMap: t, normalScale: new THREE.Vector2(0.55, 0.55) })); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.receiveShadow = true; this.scene.add(m);
    this.updaters.push((_d, s) => { t.offset.set(s * 0.004, s * 0.007); });
  }
  /** A windsock on a mast (the mast model is placed by the level). It swings and lifts with the wind. */
  windsock(x: number, y: number, z: number, wind: () => number, scale = 1) {
    const g = new THREE.Group(), n = 5, segs: THREE.Group[] = []; g.position.set(x, y, z); g.scale.setScalar(scale); let par: THREE.Object3D = g;
    for (let i = 0; i < n; i++) { const s = new THREE.Group(); if (i) s.position.x = 0.5; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3 - i * 0.034, 0.3 - (i + 1) * 0.034, 0.5, 14, 1, true).rotateZ(Math.PI / 2).translate(0.25, 0, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf6f2e8 : 0xff5a1f, side: THREE.DoubleSide, roughness: 0.8 })); m.castShadow = true; s.add(m); par.add(s); par = s; segs.push(s); }
    this.scene.add(g); this.updaters.push((_d, t) => { const w = wind(), k = clamp(Math.abs(w) / 6, 0, 1), droop = 1.45 * (1 - k) ** 1.6; g.rotation.y = (w < 0 ? Math.PI : 0) + Math.sin(t * 0.7) * 0.18; segs.forEach((s, i) => { s.rotation.z = -(i ? droop * 0.16 : droop * 0.42) + Math.sin(t * (3 + k * 6) - i * 1.1) * (0.03 + k * 0.05); }); });
  }
  ground(color: number, size = 3000) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.y = this.groundY; m.receiveShadow = true; this.scene.add(m);
  }
  sea(y: number, color: number, z: number) {
    this.water = y;
    const geo = new THREE.PlaneGeometry(1400, 900, 110, 70); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, z);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.35, flatShading: true })); m.position.y = y; m.receiveShadow = true; this.scene.add(m);
    const p = geo.attributes.position, base = Float32Array.from(p.array as Float32Array);
    this.updaters.push((_dt, t) => { for (let i = 0; i < p.count; i++) { const x = base[i * 3], zz = base[i * 3 + 2]; p.setY(i, Math.sin(x * 0.09 + t * 0.9) * 0.16 + Math.sin(zz * 0.13 + x * 0.04 - t * 1.2) * 0.17); } p.needsUpdate = true; });
  }
  finish() {
    if (!this.parts.empty) { const m = new THREE.Mesh(this.parts.geometry(), matStd); m.castShadow = m.receiveShadow = true; this.scene.add(m); }
    if (!this.glow.empty) this.scene.add(new THREE.Mesh(this.glow.geometry(), matGlow));
    for (const t of this.towers.values()) { const m = new THREE.Mesh(mergeGeometries(t.geos, false)!, t.mat); m.castShadow = m.receiveShadow = true; this.scene.add(m); }
    this.movers.forEach(m => m.finish()); this.drawHalos();
  }
  /** First solid thing on the segment (glass is skipped). */
  blocked(a: V3, b: V3) { for (const k of this.boxes) if (!k.dead && !k.glass && segBox(a, b, k)) return true; return false; }
  dispose() {
    this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const a = m.material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined; for (const k of Array.isArray(a) ? a : a ? [a] : []) if (k.map || k.normalMap) { k.map?.dispose(); k.normalMap?.dispose(); k.emissiveMap?.dispose(); k.dispose(); } if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose(); if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).skeleton.dispose(); });
    this.env?.dispose();
    this.sun.shadow.map?.dispose();
  }
}

/** Cheap particles: one instanced mesh of little cubes. */
export class Particles {
  mesh: THREE.InstancedMesh; private n = 420; private i = 0;
  private d = Array.from({ length: this.n }, () => ({ p: v3(), v: v3(), life: 0, max: 1, s: 0, g: 0, grow: 0, r: 0 }));
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private sc = v3();
  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.85 }), this.n);
    this.mesh.frustumCulled = false; const c = new THREE.Color(1, 1, 1); this.m.makeScale(0, 0, 0);
    for (let i = 0; i < this.n; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, c); } scene.add(this.mesh);
  }
  emit(p: V3, count: number, color: number, o: { dir?: V3; speed?: number; spread?: number; size?: number; life?: number; g?: number; grow?: number } = {}) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const x = this.d[this.i]; x.p.copy(p); const sp = o.spread ?? 1;
      x.v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(sp); if (o.dir) x.v.addScaledVector(o.dir, (o.speed ?? 2) * rand(0.4, 1));
      x.max = x.life = (o.life ?? 0.8) * rand(0.6, 1.2); x.s = (o.size ?? 0.04) * rand(0.6, 1.3); x.g = o.g ?? 9; x.grow = o.grow ?? 0; x.r = rand(0, 6);
      this.mesh.setColorAt(this.i, c); this.i = (this.i + 1) % this.n;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    this.d.forEach((x, i) => {
      if (x.life <= 0) return;
      x.life -= dt; x.v.y -= x.g * dt; x.v.multiplyScalar(1 - 0.8 * dt); x.p.addScaledVector(x.v, dt);
      const f = Math.max(0, x.life / x.max), s = (x.s + x.grow * (1 - f)) * Math.min(1, f * 2.5); this.e.set(x.r + x.life * 5, x.r, 0); this.q.setFromEuler(this.e);
      this.mesh.setMatrixAt(i, this.m.compose(x.p, this.q, this.sc.setScalar(s)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
