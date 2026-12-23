"""Models made for Longshot in Blender: the harbour props and the player's rifle.
Usage: python harbour.py <output.glb> <folder with Quaternius' CC0 "Ultimate Buildings Pack" .glb files>   (needs `pip install bpy`). Units are metres, front faces -Y. Colours are vertex colours."""
import bpy, bmesh, sys, math, os, random
from mathutils import Vector as V, Matrix as Mx
OUT = sys.argv[1]; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); col = bpy.context.scene.collection
def lin(h): return tuple(((c / 255 + 0.055) / 1.055) ** 2.4 if c / 255 > 0.04045 else c / 255 / 12.92 for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255)) + (1,)
class Model:
    """Collects bevelled primitives into one mesh."""
    def __init__(s, name): s.name, s.bm = name, bmesh.new(); s.cl = s.bm.loops.layers.float_color.new("Color"); s.smooth = set()
    def add(s, bm, color, m=None, bevel=0.0, seg=1):
        if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.5], offset=bevel, segments=seg, affect="EDGES", profile=0.7, clamp_overlap=True)
        if m: bm.transform(m)
        c = lin(color); mp = {v: s.bm.verts.new(v.co) for v in bm.verts}
        for f in bm.faces:
            try: n = s.bm.faces.new([mp[v] for v in f.verts])
            except ValueError: continue
            n.smooth = True
            for l in n.loops: l[s.cl] = c
        bm.free(); return s
    def box(s, x, y, z, w, d, h, color, bevel=0.02, rot=(0, 0, 0), seg=1):      # centre x, y; base z
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Mx.Diagonal((w, d, h, 1)))
        return s.add(bm, color, Mx.Translation((x, y, z + h / 2)) @ (Mx.Rotation(rot[2], 4, "Z") @ Mx.Rotation(rot[1], 4, "Y") @ Mx.Rotation(rot[0], 4, "X")), bevel, seg)
    def cyl(s, a, b, r1, r2, color, seg=16, bevel=0.0):
        a, b = V(a), V(b); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=(b - a).length)
        return s.add(bm, color, Mx.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4(), bevel)
    def beam(s, a, b, t, color, t2=None):
        a, b = V(a), V(b); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Mx.Diagonal((t, t2 or t, (b - a).length, 1)))
        return s.add(bm, color, Mx.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4())
    def prism(s, pts, x0, x1, color, bevel=0.0, axis="x"):      # an outline in (y, z), pulled along x
        bm = bmesh.new(); A = [bm.verts.new((x0, p[0], p[1])) for p in pts]; C = [bm.verts.new((x1, p[0], p[1])) for p in pts]; n = len(pts)
        bm.faces.new(A[::-1]); bm.faces.new(C); [bm.faces.new((A[i], A[(i + 1) % n], C[(i + 1) % n], C[i])) for i in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return s.add(bm, color, Mx.Rotation(math.pi / 2, 4, "Z") if axis == "y" else None, bevel)
    def lathe(s, prof, color, c=(0, 0, 0), seg=20):
        bm = bmesh.new(); R = [[bm.verts.new((c[0] + math.cos(i / seg * math.tau) * r, c[1] + math.sin(i / seg * math.tau) * r, c[2] + z)) for i in range(seg)] for r, z in prof]
        for a, b in zip(R, R[1:]): [bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i])) for i in range(seg)]
        return s.add(bm, color)
    def sheet(s, rows, color, thick=0.0):
        bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rows]
        for a, b in zip(R, R[1:]): [bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])) for i in range(len(a) - 1)]
        if thick: bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return s.add(bm, color)
    def wheel(s, x, y, z, r, w, hub=0xb8bcc0):
        s.cyl((x - w / 2, y, z), (x + w / 2, y, z), r, r, 0x17181a, 20, 0.03); sx = 1 if x > 0 else -1; return s.cyl((x + sx * w * 0.42, y, z), (x + sx * (w * 0.5 + 0.02), y, z), r * 0.55, r * 0.5, hub, 12, 0.01)
    def done(s):
        me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free(); me.set_sharp_from_angle(angle=0.6); o = bpy.data.objects.new(s.name, me); col.objects.link(o); me.materials.append(mat); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
        print("MODEL", s.name, len(me.vertices), sum(len(p.vertices) - 2 for p in me.polygons)); return o
mat = bpy.data.materials.new("paint"); WHITE = 0xffffff      # white parts are tinted by the game

# ---------- shipping container, 6.06 x 2.44 x 2.59 ----------
c = Model("container"); L, W, H = 6.06, 2.44, 2.59; fr = 0xd6d6d6
for sx in (-1, 1):
    for sy in (-1, 1):
        c.box(sx * (L / 2 - 0.08), sy * (W / 2 - 0.08), 0, 0.16, 0.16, H, fr, 0.015)
        for z in (0, H - 0.13): c.box(sx * (L / 2 - 0.09), sy * (W / 2 - 0.09), z, 0.2, 0.2, 0.13, 0x9a9a9a, 0.015)
for sy in (-1, 1): c.box(0, sy * (W / 2 - 0.05), 0.02, L - 0.3, 0.1, 0.14, fr, 0.01); c.box(0, sy * (W / 2 - 0.04), H - 0.11, L - 0.3, 0.08, 0.09, fr, 0.01)
def corr(n, a, b, d):      # a corrugated run from a to b: (position, depth)
    out = []; st = (b - a) / n
    for i in range(n): x = a + i * st; out += [(x, 0), (x + st * 0.32, 0), (x + st * 0.5, d), (x + st * 0.82, d)]
    return out + [(b, 0)]
cr = corr(20, -L / 2 + 0.15, L / 2 - 0.15, 0.045)
for sy in (-1, 1): c.sheet([[(x, sy * (W / 2 - 0.02 - d), z) for x, d in cr] for z in (0.12, H - 0.08)], WHITE)
c.sheet([[(x, y, H - 0.035 - d * 0.5) for x, d in cr] for y in (-W / 2 + 0.06, W / 2 - 0.06)], 0xe6e6e6)
c.sheet([[(-L / 2 + 0.03 + d, y, z) for y, d in corr(8, -W / 2 + 0.15, W / 2 - 0.15, 0.045)] for z in (0.1, H - 0.1)], WHITE)
for sy in (-1, 1):      # doors with lock bars at the +x end
    c.box(L / 2 - 0.05, sy * (W / 4 - 0.03), 0.14, 0.06, W / 2 - 0.14, H - 0.28, 0xf2f2f2, 0.012)
    for k in (0.28, 0.78):
        y = sy * (k * (W / 2 - 0.12) + 0.03); c.cyl((L / 2 + 0.01, y, 0.1), (L / 2 + 0.01, y, H - 0.1), 0.02, 0.02, 0xb4b8bb, 8); c.box(L / 2 + 0.02, y + sy * 0.12, 1.05, 0.03, 0.26, 0.05, 0xb4b8bb, 0.005)
        for z in (0.35, 1.3, 2.2): c.box(L / 2 + 0.005, y, z, 0.05, 0.1, 0.05, 0x9a9a9a, 0.005)
c.box(0, 0, 0.1, L - 0.2, W - 0.2, 0.06, 0x5a5048, 0); c.done()

# ---------- portal crane: legs, bogies, lattice jib over the quay (towards -Y), trolley, cab, machinery ----------
c = Model("crane"); Yc, Dk = 0xf0b21e, 0x33383d; TOP = 24.0
for sx in (-1, 1):
    for sy in (-1, 1):
        c.beam((sx * 6, sy * 3.4, 1.2), (sx * 5.2, sy * 2.9, TOP), 0.75, Yc); c.box(sx * 6, sy * 3.4, 0.35, 1.0, 2.6, 0.9, Yc, 0.08)
        for k in (-0.8, 0, 0.8): c.cyl((sx * 6 - 0.28, sy * 3.4 + k, 0.36), (sx * 6 + 0.28, sy * 3.4 + k, 0.36), 0.36, 0.36, Dk, 18, 0.04)
    c.box(sx * 6, 0, 1.6, 0.8, 7.4, 0.8, Yc, 0.06); c.beam((sx * 5.9, -3.2, 3.2), (sx * 5.4, 3.0, 15), 0.3, Yc); c.beam((sx * 5.9, 3.2, 3.2), (sx * 5.4, -3.0, 15), 0.3, Yc); c.beam((sx * 5.45, -3.1, 15.4), (sx * 5.45, 3.1, 15.4), 0.5, Yc)
    for i in range(5): c.box(sx * 6, -2.6 + i * 0.45, 1.75, 0.83, 0.2, 0.5, 0x1d1f21, 0, rot=(0.6, 0, 0))
c.box(0, 2.9, 15.1, 10.6, 0.5, 0.6, Yc, 0.05); c.box(0, 2.9, TOP - 0.4, 11.2, 0.9, 1.3, Yc, 0.06); c.box(0, -2.9, TOP - 0.4, 11.2, 0.9, 1.3, Yc, 0.06)
Y0, Y1, zt = -17.0, 13.0, TOP + 2.7      # lattice girder pair
for sx in (-1, 1):
    x = sx * 1.25; c.beam((x, Y0, TOP + 0.95), (x, Y1, TOP + 0.95), 0.34, Yc); c.beam((x * 0.8, Y0 + 1.5, zt), (x * 0.8, Y1, zt), 0.24, Yc); n = 15
    for i in range(n):
        a = Y0 + 1.5 + (Y1 - Y0 - 1.5) * i / n; b = Y0 + 1.5 + (Y1 - Y0 - 1.5) * (i + 1) / n; m = (a + b) / 2; c.beam((x, a, TOP + 1), (x * 0.8, m, zt), 0.13, Yc); c.beam((x * 0.8, m, zt), (x, b, TOP + 1), 0.13, Yc)
    c.beam((x, Y0, TOP + 1), (x * 0.8, Y0 + 1.5, zt), 0.18, Yc)
for i in range(16): y = Y0 + 1.5 + (Y1 - Y0 - 1.5) * i / 15; c.beam((-1, y, zt), (1, y, zt), 0.1, Yc)
for sx in (-1, 1): c.beam((sx * 1.0, 3, zt), (0, 1, TOP + 8), 0.28, Yc); c.beam((0, 1, TOP + 8), (sx * 0.9, -15, zt), 0.09, Dk); c.beam((0, 1, TOP + 8), (sx * 0.9, 12.4, zt), 0.09, Dk)
c.box(0, 1, TOP + 7.8, 0.7, 0.7, 0.5, Yc, 0.05); c.cyl((0, 1, TOP + 8.3), (0, 1, TOP + 8.6), 0.12, 0.1, 0xff3a2a, 10)
c.box(0, 9.6, TOP + 1.2, 3.0, 4.6, 2.5, 0xe9e6dc, 0.08); c.box(0, 9.6, TOP + 3.7, 3.2, 4.8, 0.14, Dk, 0.03); [c.box(sx * 1.51, 9.6 + k, TOP + 2.0, 0.04, 0.9, 1.0, 0x4a5056, 0.01) for sx in (-1, 1) for k in (-1.3, 0, 1.3)]
c.box(2.7, -4.6, TOP - 2.1, 2.0, 2.4, 2.5, 0xf3f0e6, 0.08); c.box(2.7, -5.81, TOP - 1.7, 1.7, 0.05, 1.6, 0x24343f, 0.01); c.box(3.71, -4.7, TOP - 1.2, 0.05, 1.7, 1.1, 0x24343f, 0.01); c.box(2.7, -4.6, TOP + 0.4, 2.2, 2.6, 0.12, Dk, 0.02)
for i in range(3):      # ladder and landings up one leg
    z = 2 + i * 7; c.box(-7.0, 3.3, z + 6.6, 1.4, 1.6, 0.08, 0x6b7076, 0); [c.beam((-7.6 + a, 4.05, z + 6.6), (-7.6 + a, 4.05, z + 7.6), 0.04, Yc) for a in (0, 0.6, 1.2)]; c.beam((-7.6, 4.05, z + 7.6), (-6.4, 4.05, z + 7.6), 0.04, Yc)
    [c.beam((-6.95 + s * 0.22, 3.3, z), (-6.75 + s * 0.22, 3.2, z + 6.6), 0.05, Yc) for s in (-1, 1)]; [c.beam((-7.17, 3.29, z + 0.3 * q), (-6.73, 3.29, z + 0.3 * q), 0.03, Yc) for q in range(1, 22)]
c.done()
c = Model("hook"); c.box(0, 0, 0.55, 0.62, 0.46, 0.75, 0xf0b21e, 0.07); [c.cyl((sx * 0.33, 0, 0.98), (sx * 0.4, 0, 0.98), 0.24, 0.22, 0x33383d, 18) for sx in (-1, 1)]; [c.box(0, -0.235, 0.62 + i * 0.2, 0.6, 0.02, 0.09, 0x1d1f21, 0, rot=(0, 0.5, 0)) for i in range(3)]; c.cyl((0, 0, 0.3), (0, 0, 0.6), 0.09, 0.12, 0x5a5f64, 12)
pts = [V((math.sin(a) * 0.2, 0, math.cos(a) * 0.2 + 0.1)) for a in [0.2 + i * 0.42 for i in range(11)]]; [c.cyl(a, b, 0.065, 0.06, 0x5a5f64, 10) for a, b in zip(pts, pts[1:])]; c.done()

# ---------- yard vehicles ----------
def cab(c, y, z, w, col, glass=0x22313b):
    p = [(y - 1.0, z), (y - 1.06, z + 1.0), (y - 0.8, z + 2.0), (y + 0.75, z + 2.1), (y + 0.85, z)]; c.prism(p, -w / 2, w / 2, col, 0.07); c.prism([(y - 1.075, z + 1.02), (y - 0.86, z + 1.85), (y - 0.83, z + 1.85), (y - 1.03, z + 1.02)], -w / 2 + 0.14, w / 2 - 0.14, glass)
    for sx in (-1, 1): c.prism([(y - 0.9, z + 1.05), (y - 0.7, z + 1.82), (y + 0.2, z + 1.86), (y + 0.2, z + 1.05)], sx * (w / 2 + 0.012) - 0.01, sx * (w / 2 + 0.012) + 0.01, glass); c.box(sx * (w / 2 + 0.16), y - 1.0, z + 1.1, 0.1, 0.16, 0.45, 0x17181a, 0.02); c.box(sx * (w / 2 - 0.3), y - 1.03, z + 0.28, 0.34, 0.08, 0.2, 0xfff2c8, 0.02); c.box(sx * (w / 2 + 0.012), y - 0.1, z + 0.85, 0.03, 0.2, 0.05, 0x17181a, 0)
    c.box(0, y - 1.03, z + 0.3, w - 1.1, 0.06, 0.45, 0x1d1f21, 0.01); c.box(0, y - 1.08, z - 0.2, w, 0.22, 0.3, 0x3a3e42, 0.03)
c = Model("truck"); cab(c, -2.9, 0.95, 2.3, WHITE); c.box(0, 1.1, 0.72, 1.0, 9.0, 0.28, 0x2a2d30, 0.03); c.box(0, 1.5, 1.0, 2.46, 6.3, 0.16, 0x4a4e52, 0.02)
for y in (-2.9, 2.7, 3.9): [c.wheel(sx * 1.02, y, 0.5, 0.5, 0.32) for sx in (-1, 1)]
[c.box(sx * 1.05, -0.4, 0.55, 0.4, 1.1, 0.5, 0x8a9096, 0.05) for sx in (-1, 1)]; [c.box(sx * 0.95, 4.68, 0.85, 0.3, 0.05, 0.13, 0xc22a1c, 0.01) for sx in (-1, 1)]; c.cyl((0.9, -1.75, 1.3), (0.9, -1.75, 3.3), 0.08, 0.08, 0xb8bcc0, 12); c.done()
c = Model("forklift"); O = 0xf28c1c; c.box(0, 0.25, 0.35, 1.05, 1.6, 0.55, O, 0.08, seg=2); c.box(0, 0.85, 0.85, 1.0, 0.55, 0.5, 0x2a2d30, 0.09, seg=2); c.box(0, 0.25, 0.9, 0.5, 0.5, 0.16, 0x17181a, 0.05); c.box(0, 0.5, 1.02, 0.48, 0.12, 0.5, 0x17181a, 0.05)
for sx in (-1, 1):
    c.beam((sx * 0.46, -0.45, 0.9), (sx * 0.42, -0.2, 2.1), 0.07, 0x2a2d30); c.beam((sx * 0.46, 1.0, 1.3), (sx * 0.42, 0.75, 2.1), 0.07, 0x2a2d30); c.beam((sx * 0.3, -0.72, 0.1), (sx * 0.3, -0.66, 2.3), 0.1, 0x3a3e42, 0.13); c.box(sx * 0.27, -1.3, 0.1, 0.12, 1.1, 0.05, 0x8a9096, 0.01); c.beam((sx * 0.27, -0.8, 0.1), (sx * 0.27, -0.8, 0.8), 0.07, 0x8a9096); c.wheel(sx * 0.5, -0.4, 0.3, 0.3, 0.22, 0xf0ead8); c.wheel(sx * 0.48, 0.85, 0.24, 0.24, 0.2, 0xf0ead8)
c.box(0, 0.28, 2.08, 0.95, 1.1, 0.06, 0x2a2d30, 0.02); c.box(0, -0.7, 2.25, 0.72, 0.1, 0.08, 0x3a3e42, 0); c.box(0, -0.78, 0.5, 0.8, 0.05, 0.08, 0x8a9096, 0); c.cyl((0, -0.32, 1.0), (0, -0.2, 1.2), 0.17, 0.17, 0x17181a, 14); c.cyl((0, 0.7, 2.14), (0, 0.7, 2.26), 0.07, 0.06, 0xffa030, 10); c.done()

# ---------- small things ----------
c = Model("bollard"); c.lathe([(0.34, 0), (0.34, 0.06), (0.22, 0.1), (0.17, 0.3), (0.19, 0.4), (0.3, 0.46), (0.31, 0.54), (0.24, 0.6), (0, 0.62)], 0x2c3034); c.done()
c = Model("pallet"); WD = 0xb98a58
for i in range(6): c.box(0, -0.5 + i * 0.2, 0.12, 1.2, 0.14, 0.025, WD, 0.004)
for x in (-0.53, 0, 0.53): c.box(x, 0, 0.0, 0.1, 1.1, 0.12, 0x9a7044, 0.004)
c.done()
c = Model("crate"); c.box(0, 0, 0.04, 1.04, 1.04, 0.98, 0xa87848, 0.0)
for sx in (-1, 1):
    for a in range(2):
        r = lambda x, y: (x, y) if a == 0 else (y, x)
        for x in (-0.49, 0.49): p = r(x, sx * 0.53); c.box(p[0], p[1], 0, *( (0.13, 0.05) if a == 0 else (0.05, 0.13)), 1.08, 0xc2935c, 0.008)
        for z in (0, 0.95): p = r(0, sx * 0.535); c.box(p[0], p[1], z, *((1.1, 0.05) if a == 0 else (0.05, 1.1)), 0.13, 0xc2935c, 0.008)
        q = r(0, sx * 0.53); c.box(q[0], q[1], 0.475, *((1.22, 0.035) if a == 0 else (0.035, 1.22)), 0.12, 0xb5844f, 0.006, rot=(0, 0.72, 0) if a == 0 else (0.72, 0, 0))
for i in range(5): c.box(-0.42 + i * 0.21, 0, 1.02, 0.19, 1.08, 0.03, 0xb98a58, 0.005)
c.done()
c = Model("sacks")
for k, (x, y, z, r) in enumerate([(-0.3, -0.25, 0.14, 0.1), (0.32, -0.25, 0.14, -0.1), (-0.3, 0.28, 0.14, 0.05), (0.32, 0.28, 0.14, 0), (0, -0.2, 0.34, 1.5), (0.05, 0.25, 0.34, 1.6), (0, 0.02, 0.53, 0.2)]): c.box(x, y, z, 0.62, 0.46, 0.2, [0xd8c8a4, 0xcdbb94, 0xe0d2b2][k % 3], 0.085, rot=(0, 0, r), seg=3)
for i in range(6): c.box(0, -0.5 + i * 0.2, 0.12, 1.2, 0.14, 0.025, WD, 0.004)
for x in (-0.53, 0, 0.53): c.box(x, 0, 0.0, 0.1, 1.1, 0.12, 0x9a7044, 0.004)
c.done()
c = Model("drum"); c.lathe([(0.0, 0.86), (0.27, 0.86), (0.275, 0.9), (0.3, 0.9), (0.3, 0.88), (0.288, 0.86), (0.288, 0.62), (0.3, 0.6), (0.288, 0.58), (0.288, 0.32), (0.3, 0.3), (0.288, 0.28), (0.288, 0.03), (0.3, 0.01), (0.3, 0), (0, 0)][::-1], 0xc22a1c, seg=22); c.lathe([(0.291, 0.35), (0.291, 0.55)], 0xf2c230, seg=22); c.cyl((0.15, 0, 0.86), (0.15, 0, 0.895), 0.035, 0.035, 0x8a9096, 10); c.done()
c = Model("lamp"); c.lathe([(0.2, 0), (0.2, 0.08), (0.14, 0.14), (0.12, 0.9), (0.08, 0.95), (0.055, 8.0)], 0x4a5056, seg=12); c.beam((0, 0, 7.9), (0, -1.6, 8.35), 0.08, 0x4a5056); c.box(0, -1.75, 8.28, 0.32, 0.8, 0.14, 0x33383d, 0.04); c.done()
c = Model("rope")
for k in range(5):
    r = 0.4 - k * 0.035; z = 0.05 + k * 0.075; q = [V((math.cos(i / 18 * math.tau) * r, math.sin(i / 18 * math.tau) * r, z)) for i in range(19)]; [c.cyl(a, b, 0.045, 0.045, 0xc8b182, 6) for a, b in zip(q, q[1:])]
c.done()
# windsock mast (the sock is animated by the game)
c = Model("mast"); c.lathe([(0.16, 0), (0.16, 0.06), (0.06, 0.1), (0.045, 6.5)], 0xe8e4da, seg=10); c.cyl((0, 0, 6.5), (0, 0, 6.62), 0.07, 0.05, 0xc22a1c, 10); c.done()

# ---------- fishing boat, bow towards +x, waterline at 0 ----------
c = Model("boat"); n = 14; hull = []
def sec(u):      # half-width, keel depth and gunwale height along the hull, u from 0 (stern) to 1 (bow)
    return (1.95 * (1 - max(0, (u - 0.5) / 0.5) ** 2.2) * (0.86 + 0.14 * min(1, u * 4)), -0.75 + 0.7 * max(0, u - 0.75) / 0.25 * 0.8, 1.45 + 1.0 * max(0, u - 0.45) ** 1.6 * 2)
for sy in (-1, 1):
    for (a0, a1, colr) in ((0.0, 0.52, 0x8a2a20), (0.52, 0.60, 0xf4f1e6), (0.60, 1.0, 0x2c5f8c)):
        rows = []
        for i in range(n + 1):
            u = i / n; w, k, g = sec(u); x = -6 + u * 12.4; r = []
            for q in range(4): t = a0 + (a1 - a0) * q / 3; z = k + (g - k) * t; r.append((x + max(0, u - 0.8) * t * 1.6, sy * max(0.02, w * min(1, (0.35 + 0.95 * t) if t < 0.68 else 1)), z))
            rows.append(r)
        c.sheet(rows, colr)
w, k, g = sec(0); c.sheet([[(-6, y * w * min(1, 0.35 + 0.95 * t), k + (g - k) * t) for y in (-1, 0, 1)] for t in (0, 0.3, 0.68, 1)], 0x2c5f8c)
c.sheet([[(-6 + i / n * 12.4 + max(0, i / n - 0.8) * 1.0, s * max(0.02, sec(i / n)[0] - 0.06), 1.12 + max(0, i / n - 0.55) * 0.9) for s in (-1, 0, 1)] for i in range(n + 1)], 0xa87c4c)
for sy in (-1, 1):
    P = [(-6 + i / n * 12.4 + max(0, i / n - 0.8) * 1.6, sy * max(0.03, sec(i / n)[0]), sec(i / n)[2]) for i in range(n + 1)]; [c.beam(a, b, 0.11, 0xf4f1e6) for a, b in zip(P, P[1:])]
    R = [(p[0], p[1] * 0.96, p[2] + 0.6) for p in P[8:]]; [c.beam(a, b, 0.035, 0xb8bcc0) for a, b in zip(R, R[1:])]; [c.beam(p, r, 0.03, 0xb8bcc0) for p, r in zip(P[8:], R)]
c.box(-1.9, 0, 1.1, 3.0, 2.3, 2.35, 0xf4f1e6, 0.07); c.box(-1.8, 0, 3.45, 3.6, 2.7, 0.12, 0xb5432f, 0.04); c.box(-1.9, 0, 3.55, 0.9, 0.9, 0.35, 0xf4f1e6, 0.05)
for k in range(3): [c.box(-2.85 + k * 0.95, sy * 1.155, 2.35, 0.7, 0.03, 0.65, 0x22313b, 0.02) for sy in (-1, 1)]
[c.box(-0.39, y, 2.35, 0.03, 0.65, 0.7, 0x22313b, 0.02) for y in (-0.72, 0, 0.72)]
c.cyl((2.3, 0, 1.1), (2.2, 0, 6.2), 0.1, 0.07, 0xd9a13a, 12); c.beam((2.28, 0, 2.3), (5.2, 0, 4.7), 0.1, 0xd9a13a); c.beam((2.2, 0, 6.1), (5.1, 0, 4.65), 0.025, 0x22262a); c.beam((2.2, 0, 6.1), (6.5, 0, 2.6), 0.025, 0x22262a); c.beam((2.2, 0, 6.1), (-1.9, 0, 3.9), 0.025, 0x22262a)
c.cyl((-5.0, -0.9, 1.75), (-5.0, 0.9, 1.75), 0.42, 0.42, 0x2f8a6a, 14, 0.04); [c.box(-5.0, sy * 1.0, 1.1, 0.7, 0.12, 1.1, 0xf0b21e, 0.03) for sy in (-1, 1)]
[c.box(3.4 + (i % 2) * 0.75, -0.45 + (i // 2) * 0.8, 1.35, 0.65, 0.5, 0.32, [0xf28c1c, 0x2f8ad0, 0xf28c1c, 0xe9e6dc][i], 0.03) for i in range(4)]
for x in (-4, -1.5, 1): [c.lathe([(0.02, 0), (0.17, 0.06), (0.2, 0.3), (0.17, 0.52), (0.02, 0.58)], 0xf28c1c, (x, sy * (sec((x + 6) / 12.4)[0] + 0.13), 0.75), 12) for sy in (-1, 1)]
c.done()

# ---------- warehouse (white = wall colour), 24 x 12 ----------
c = Model("warehouse"); wr = corr(48, -12, 12, 0.08)
for y, f in ((-6, 1), (6, -1)): c.sheet([[(x, y + f * d, z) for x, d in wr] for z in (0.9, 6)], WHITE)
for x, f in ((-12, 1), (12, -1)): c.sheet([[(x + f * d, y, 0.9) for y, d in corr(24, -6, 6, 0.08)], [(x + f * d, y, 6 + (6 - abs(y)) * 0.45) for y, d in corr(24, -6, 6, 0.08)]], WHITE)
c.box(0, 0, 0, 24.1, 12.1, 0.9, 0x9a958c, 0.04)
for sy in (-1, 1): c.sheet([[(x, sy * 6.4, 5.95 - d + 0.02) for x, d in corr(40, -12.4, 12.4, 0.07)], [(x, 0, 8.8 - d) for x, d in corr(40, -12.4, 12.4, 0.07)]], 0x7f878c)
c.box(0, 0, 8.75, 24.8, 0.6, 0.12, 0x6a7176, 0.02)
for x in (-7.5, 0, 7.5):
    c.box(x, -6.03, 0.02, 4.4, 0.14, 4.5, 0x4a5056, 0.03); [c.box(x, -6.1, 0.1 + i * 0.36, 4.0, 0.08, 0.32, 0xc9cdd0 if x else 0xe0a02c, 0.02) for i in range(12)]; c.box(x, -6.5, 4.9, 4.8, 1.0, 0.1, 0x5a6166, 0.02, rot=(0.15, 0, 0)); c.box(x - 1.75, -6.25, 5.2, 0.3, 0.2, 0.2, 0xfff0c0, 0.03)
for x in (-3.8, 3.8): c.box(x, -6.0, 3.4, 1.8, 0.12, 1.1, 0xf0f0ec, 0.02); c.box(x, -6.04, 3.5, 1.6, 0.1, 0.9, 0x3a4c58, 0.01); c.box(x, -6.08, 3.5, 0.05, 0.1, 0.9, 0xf0f0ec, 0)
for x in (-8, -2, 4, 10): c.box(x, 2.2, 7.6, 0.9, 0.9, 1.0, 0xb8bcc0, 0.05); c.cyl((x, 2.2, 8.6), (x, 2.2, 8.9), 0.55, 0.2, 0x8a9096, 14)
c.done()

# ---------- the player's rifle: bore along +z in the game (so -y here), origin at the receiver ----------
c = Model("rifle"); ST, BK, GM = 0x6a7350, 0x22262a, 0x3b4147
def side(p, w, color, b): c.prism(p, -w / 2, w / 2, color, b)      # outline as (y, z); muzzle towards -y
side([(-0.36, -0.035), (-0.38, 0.006), (-0.1, 0.018), (0.12, 0.014), (0.15, -0.005), (0.2, -0.01), (0.23, 0.03), (0.44, 0.03), (0.47, 0.012), (0.475, -0.12), (0.43, -0.128), (0.27, -0.085), (0.215, -0.09), (0.185, -0.155), (0.135, -0.15), (0.12, -0.075), (0.08, -0.055)], 0.052, ST, 0.011)
side([(0.24, 0.032), (0.255, 0.052), (0.41, 0.052), (0.425, 0.032)], 0.042, 0x59613f, 0.01); c.box(0, 0.482, -0.12, 0.046, 0.022, 0.134, 0x17181a, 0.006)
c.cyl((0, 0.13, 0.034), (0, -0.16, 0.034), 0.021, 0.021, GM, 18, 0.003); c.cyl((0, -0.16, 0.034), (0, -0.76, 0.034), 0.0145, 0.0105, BK, 16); c.cyl((0, -0.76, 0.034), (0, -0.96, 0.034), 0.0215, 0.0215, BK, 18, 0.003); [c.cyl((0, -0.79 - i * 0.035, 0.034), (0, -0.797 - i * 0.035, 0.034), 0.0226, 0.0226, GM, 18) for i in range(5)]
c.box(0, -0.02, 0.05, 0.022, 0.27, 0.012, BK, 0.002); [c.box(0, -0.14 + i * 0.022, 0.061, 0.023, 0.011, 0.005, BK, 0.001) for i in range(12)]
c.cyl((-0.018, 0.075, 0.034), (-0.066, 0.092, 0.012), 0.0055, 0.005, 0xa8adb2, 10); c.lathe([(0.001, -0.013), (0.009, -0.009), (0.013, 0), (0.009, 0.009), (0.001, 0.013)], 0x17181a, (-0.07, 0.094, 0.008), 12)
c.box(0, -0.0, -0.115, 0.032, 0.085, 0.07, BK, 0.006); side([(0.045, -0.055), (0.05, -0.085), (0.065, -0.095), (0.11, -0.095), (0.125, -0.075), (0.12, -0.07), (0.106, -0.088), (0.068, -0.088), (0.057, -0.08), (0.052, -0.055)], 0.012, BK, 0.0); c.box(0, 0.085, -0.085, 0.006, 0.008, 0.03, 0xa8adb2, 0.001)
zS = 0.112
c.cyl((0, 0.1, zS), (0, -0.12, zS), 0.0155, 0.0155, BK, 20); c.cyl((0, -0.12, zS), (0, -0.175, zS), 0.0155, 0.031, BK, 24); c.cyl((0, -0.175, zS), (0, -0.26, zS), 0.031, 0.031, BK, 24, 0.002); c.cyl((0, 0.1, zS), (0, 0.135, zS), 0.0155, 0.0225, BK, 24); c.cyl((0, 0.135, zS), (0, 0.205, zS), 0.0225, 0.022, BK, 24, 0.002); c.cyl((0, 0.15, zS), (0, 0.17, zS), 0.0242, 0.0242, GM, 24, 0.002)
c.cyl((0, -0.2605, zS), (0, -0.2612, zS), 0.027, 0.027, 0x3b2c66, 24); c.cyl((0, 0.2052, zS), (0, 0.2058, zS), 0.019, 0.019, 0x2a3c55, 24)
c.cyl((0, 0, zS), (0, 0, zS + 0.036), 0.0125, 0.0125, GM, 16, 0.002); c.cyl((0, 0, zS + 0.036), (0, 0, zS + 0.042), 0.0105, 0.01, 0xd9d4c4, 16); c.cyl((0, 0, zS), (-0.034, 0, zS), 0.0125, 0.0125, GM, 16, 0.002); c.cyl((0, 0, zS), (0.03, 0, zS), 0.011, 0.011, GM, 16, 0.002)
for y in (-0.085, 0.07): c.cyl((0, y - 0.012, zS), (0, y + 0.012, zS), 0.0195, 0.0195, GM, 18, 0.002); c.box(0, y, 0.064, 0.024, 0.024, 0.034, GM, 0.003)
for sx in (-1, 1): c.beam((sx * 0.012, -0.33, -0.035), (sx * 0.03, -0.5, -0.05), 0.009, BK); c.box(sx * 0.031, -0.51, -0.062, 0.014, 0.022, 0.016, 0x17181a, 0.003)
c.done()
# ---------- town houses behind the port (Quaternius, CC0), wall colour made white so the game can tint it ----------
for name, f, scale in (("house_a", "3Story_Small_Mat", 3.1), ("house_b", "4Story_Center_Mat", 3.1), ("house_c", "2Story_Wide_Mat", 3.3)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(sys.argv[2], f + ".glb")); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update()
    c = Model(name); area = {}; tris = []
    for o in new:
        if o.type != "MESH": continue
        for p in o.data.polygons:
            m = o.material_slots[p.material_index].material; m_ = m.name.split(".")[0]; area[m_] = area.get(m_, 0) + p.area; tris.append(([o.matrix_world @ o.data.vertices[v].co for v in p.vertices], m))
    wall = max(area, key=area.get); print(name, {k: round(v, 1) for k, v in area.items()}); lo = min(v.z for t, _ in tris for v in t); cache = {}
    for vs, m in tris:
        k = m.name.split(".")[0]; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value; col_ = (1, 1, 1, 1) if k == wall else (0.34, 0.31, 0.29, 1) if k == "Bricks" else (0.13, 0.12, 0.13, 1) if k == "Dark" else tuple(b); f_ = []
        for v in vs:
            v = (v - V((0, 0, lo))) * scale; q = (round(v.x, 3), round(v.y, 3), round(v.z, 3)); f_.append(cache.get(q) or cache.setdefault(q, c.bm.verts.new(v)))
        try: n_ = c.bm.faces.new(f_)
        except ValueError: continue
        n_.smooth = True
        for l in n_.loops: l[c.cl] = col_
    for o in new: bpy.data.objects.remove(o)
    c.done()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_texcoords=False, export_vertex_color="ACTIVE", export_all_vertex_colors=True); print("BYTES", os.path.getsize(OUT))
