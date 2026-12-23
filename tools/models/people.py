"""Builds public/models/people.glb from Quaternius' CC0 "Ultimate Modular Men" pack.
Usage: python people.py <folder with the pack's .glb files> <output.glb>   (needs `pip install bpy`)
Keeps the parts the game uses, reduces 49 bones to 15, relaxes the hands, splits hats and hair off the heads,
and adds a beanie and coat tails. Material names are roles ("top", "skin"...) that the game recolours."""
import bpy, sys, math, os
from mathutils import Vector as V, Matrix
SRC, OUT = sys.argv[1], sys.argv[2]
S = 0.95
BONES = ["hips", "belly", "chest", "head", "uaL", "faL", "haL", "uaR", "faR", "haR", "thL", "snL", "ftL", "thR", "snR", "ftR"]
def bone(n, x):
    side = "L" if x > 0 else "R"; n = n.split(".")[0]
    if n in ("Root", "Hips"): return "hips"
    if n == "Abdomen": return "belly"
    if n in ("Torso", "Chest", "Shoulder"): return "chest"
    if n in ("Neck", "Head"): return "head"
    return {"UpperArm": "ua", "LowerArm": "fa", "UpperLeg": "th", "LowerLeg": "sn", "Foot": "ft"}.get(n, "ha") + side

parts, joints = {}, {}      # name -> list of (verts, normals, weights, tris-by-material)
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f + ".glb"))
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for pb in arm.pose.bones:      # a relaxed hand instead of a flat one
        pb.rotation_mode = "XYZ"; n = pb.name
        if any(n.startswith(k) for k in ("Index", "Middle", "Ring", "Pinky")): curl[n] = 0.55 if n[-3] == "2" else 0.7
    bpy.context.view_layer.update()
    # curl around the world axis that runs along the knuckles (front-back in the T-pose)
    for n in sorted(curl):
        pb = arm.pose.bones.get(n)
        if not pb: continue
        m = arm.matrix_world @ pb.matrix; h = m.to_translation(); sx = 1 if h.x > 0 else -1
        r = Matrix.Translation(h) @ Matrix.Rotation(curl[n] * sx, 4, V((0, 1, 0))) @ Matrix.Translation(-h)
        pb.matrix = arm.matrix_world.inverted() @ (r @ m); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); lo = 1e9; res = {}
    for o in list(bpy.data.objects):
        if o.type != "MESH" or o.name.startswith("Icosphere"): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); mw = e.matrix_world; nm = mw.to_3x3().inverted().transposed()
        me.calc_loop_triangles(); gn = [g.name for g in o.vertex_groups]
        co = [mw @ v.co for v in me.vertices]; lo = min(lo, min(c.z for c in co)); W = []
        for v in me.vertices: W.append([(gn[g.group], g.weight) for g in v.groups if g.weight > 0.01])
        tri = [([l for l in t.loops], [i for i in t.vertices], o.material_slots[t.material_index].material.name.split(".")[0]) for t in me.loop_triangles]
        no = [(nm @ V(n.vector)).normalized() for n in me.corner_normals]
        res[o.name.split("_")[-1]] = (co, W, tri, no)
    j = {}
    for pb in arm.pose.bones:
        h = arm.matrix_world @ pb.head; j[pb.name] = h
    if not joints:
        for n in ("Hips", "Abdomen", "Chest", "Neck", "Head", "UpperArm.L", "LowerArm.L", "Hand.L", "UpperLeg.L", "LowerLeg.L", "Foot.L"): joints[n] = (j[n] - V((0, 0, lo))) * S
        print("FLOOR", lo, "JOINTS", {k: [round(x, 3) for x in v] for k, v in joints.items()})
    jx = {n: p.x for n, p in j.items()}
    return {k: ([(c - V((0, 0, lo))) * S for c in co], [[(bone(n, jx[n]), w) for n, w in ws] for ws in W], tri, no) for k, (co, W, tri, no) in res.items()}
curl = {}
def keep(src, name, roles, test=None):
    """roles: source material -> role; anything else is dropped. test(centre) can drop triangles."""
    co, W, tri, no = src; out = parts.setdefault(name, {"v": [], "n": [], "w": [], "f": []}); idx = {}
    for loops, vs, mat in tri:
        r = roles.get(mat)
        if r is None: continue
        c = (co[vs[0]] + co[vs[1]] + co[vs[2]]) / 3
        if test and not test(c, mat): continue
        f = []
        for l, v in zip(loops, vs):
            key = (v, tuple(round(x, 2) for x in no[l]), r)
            if key not in idx:
                idx[key] = len(out["v"]); d = {}
                for b, w in W[v]: d[b] = d.get(b, 0) + w
                out["v"].append(co[v]); out["n"].append(no[l]); out["w"].append(d)
            f.append(idx[key])
        out["f"].append((f, r))

suit = load("Suit"); work = load("Worker"); adv = load("Adventurer"); cas = load("Casual2"); pur = load("Casual"); farm = load("Farmer"); swat = load("Swat")
def info(n, s):
    zs = {}
    for l, vs, m in s[2]:
        for v in vs: a = zs.setdefault(m, [9, -9, 9, -9]); p = s[0][v]; a[0] = min(a[0], p.z); a[1] = max(a[1], p.z); a[2] = min(a[2], p.y); a[3] = max(a[3], p.y)
    print(n, {k: [round(x, 3) for x in v] for k, v in zs.items()})
for n, s in (("suit", suit), ("worker", work), ("adv", adv), ("casual2", cas), ("casual", pur), ("farmer", farm), ("swat", swat)):
    info(n, s["Head"])
keep(suit["Body"], "body_suit", {"Suit": "top", "White": "shirt", "Tie": "tie", "Skin": "hand"})
keep(work["Body"], "body_vest", {"Worker_Yellow": "stripe", "Worker_Vest": "top", "LightBrown": "shirt", "Skin": "hand"})
keep(pur["Body"], "body_shirt", {"Purple": "top", "Skin": "hand"})
keep(suit["Legs"], "legs_suit", {"Suit": "pants"}); keep(work["Legs"], "legs_work", {"Brown": "pants", "Brown2": "pants2"})
keep(cas["Legs"], "legs_jeans", {"LightBlue": "pants"})
keep(suit["Feet"], "feet_shoe", {"Black": "shoes"}); keep(work["Feet"], "feet_boot", {"Black": "shoes", "Grey": "sole"})
face = {"Skin": "skin", "Skin_Darker": "skin2", "Eyebrows": "brow", "Eye": "eye"}
keep(suit["Head"], "head_a", face); keep(suit["Head"], "hair_a", {"Hair": "hair"})
keep(cas["Head"], "head_b", face); keep(cas["Head"], "hair_b", {"Hair": "hair"})
keep(adv["Head"], "head_c", face); chin = 0.0
keep(adv["Head"], "beard_c", {"Hair": "hair"}, lambda c, m: c.z < 1.615); keep(adv["Head"], "hair_c", {"Hair": "hair"}, lambda c, m: c.z >= 1.615)
keep(work["Head"], "head_d", face); keep(work["Head"], "beard_d", {"Moustache": "hair"}); keep(work["Head"], "hat_hardhat", {"Worker_Yellow": "hat"})

# ---------- made here: beanie and coat tails ----------
def raw(name, rings, role, weight, close_top=False, open_front=0.0, two=False):
    """rings: list of rings of points (all the same length); shaded smooth."""
    me = bpy.data.meshes.new(name); n = len(rings[0]); vs = [p for r in rings for p in r]; fs = []
    for i in range(len(rings) - 1):
        for k in range(n if not open_front else n - 1): a, b = i * n + k, i * n + (k + 1) % n; fs.append((a, b, b + n, a + n))
    if close_top: vs.append(sum(rings[-1], V()) / n); t = len(vs) - 1; fs += [((len(rings) - 1) * n + k, (len(rings) - 1) * n + (k + 1) % n, t) for k in range(n)]
    me.from_pydata(vs, [], fs); me.update()
    if two:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=0.9); me.calc_loop_triangles(); out = parts.setdefault(name, {"v": [], "n": [], "w": [], "f": []}); idx = {}
    for t in me.loop_triangles:
        f = []
        for l, v in zip(t.loops, t.vertices):
            no = V(me.corner_normals[l].vector); key = (v, tuple(round(x, 2) for x in no))
            if key not in idx: idx[key] = len(out["v"]); p = me.vertices[v].co.copy(); out["v"].append(p); out["n"].append(no); out["w"].append(weight(p))
            f.append(idx[key])
        out["f"].append((f, role))
bpy.ops.wm.read_factory_settings(use_empty=True)
hs = [p for l, vs, m in suit["Head"][2] if m == "Skin" for p in (suit["Head"][0][v] for v in vs) if p.z > 1.60]
cx, cy = 0, (min(p.y for p in hs) + max(p.y for p in hs)) / 2; rx, ry, top = max(abs(p.x) for p in hs), (max(p.y for p in hs) - min(p.y for p in hs)) / 2, max(p.z for p in hs)
print("SKULL", round(cy, 3), round(rx, 3), round(ry, 3), round(top, 3))
N = 40
def ring(z, k, knit=0.0, tilt=0.0):
    r = []
    for i in range(N):
        a = i / N * math.tau; b = k * (1 + (knit if i % 2 else -knit)); y = cy + 0.004 + math.sin(a) * (ry + 0.012) * b; r.append(V((math.cos(a) * (rx + 0.012) * b, y, z + (y - cy) * tilt)))
    return r
B = top - 0.098      # rim height, higher at the forehead
prof = [(B + 0.004, 1.00), (B, 1.03), (B + 0.010, 1.06), (B + 0.036, 1.065), (B + 0.046, 1.04), (B + 0.046, 1.01), (B + 0.072, 1.0), (B + 0.10, 0.93), (B + 0.125, 0.77), (B + 0.142, 0.5), (B + 0.149, 0.17)]
raw("hat_beanie", [ring(z, k, 0.012 if i < 6 else 0.006, -0.30) for i, (z, k) in enumerate(prof)], "hat", lambda p: {"head": 1}, close_top=True)
hipz, kneez = joints["UpperLeg.L"].z, joints["LowerLeg.L"].z
bt = [p for p in suit["Legs"][0] if p.z > hipz + 0.0]; hx, hy0, hy1 = max(abs(p.x) for p in bt), min(p.y for p in bt), max(p.y for p in bt); my = (hy0 + hy1) / 2; hy = (hy1 - hy0) / 2
M = 33; rings = []
for i in range(9):
    u = i / 8; z = hipz + 0.13 - u * 0.56; k = 0.93 + 0.17 * min(1, u / 0.25) + 0.20 * u; r = []
    for q in range(M):
        a = -math.pi / 2 + 0.10 + 0.16 * u + (math.tau - 0.20 - 0.32 * u) * q / (M - 1)      # a slit down the front
        r.append(V((math.cos(a) * hx * k * 1.04, my + math.sin(a) * hy * k * 1.06, z)))
    rings.append(r)
def tail(p):
    d = min(1, max(0, (hipz + 0.09 - p.z) / 0.34)); l = min(1, max(0, 0.5 + p.x / 0.17)); d *= 0.85
    return {"hips": 1 - d, "thL": d * l, "thR": d * (1 - l)}
raw("coat_tails", rings, "top", tail, open_front=1, two=True)

# ---------- write ----------
bpy.ops.wm.read_factory_settings(use_empty=True); col = bpy.context.scene.collection
ad = bpy.data.armatures.new("rig"); arm = bpy.data.objects.new("rig", ad); col.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT")
J = joints; ab = lambda n: V((abs(J[n].x), J[n].y, J[n].z)); pos = {"hips": V((0, J["UpperLeg.L"].y, J["UpperLeg.L"].z)), "belly": J["Abdomen"], "chest": V((0, ab("UpperArm.L").y, ab("UpperArm.L").z)), "head": J["Neck"]}
for s, f in (("L", 1), ("R", -1)):
    for b, n in (("ua", "UpperArm.L"), ("fa", "LowerArm.L"), ("ha", "Hand.L"), ("th", "UpperLeg.L"), ("sn", "LowerLeg.L"), ("ft", "Foot.L")): p = ab(n); pos[b + s] = V((p.x * f, p.y, p.z))
for b in BONES: e = ad.edit_bones.new(b); e.head = pos[b]; e.tail = pos[b] + V((0, 0, 0.05))
bpy.ops.object.mode_set(mode="OBJECT"); mats = {}; total = 0
for name, p in parts.items():
    me = bpy.data.meshes.new(name); me.from_pydata(p["v"], [], [f for f, _ in p["f"]]); o = bpy.data.objects.new(name, me); col.objects.link(o); rs = sorted({r for _, r in p["f"]})
    for r in rs: me.materials.append(mats.setdefault(r, bpy.data.materials.get(r) or bpy.data.materials.new(r)))
    for poly, (_, r) in zip(me.polygons, p["f"]): poly.material_index = rs.index(r); poly.use_smooth = True
    me.normals_split_custom_set_from_vertices(p["n"])
    for b in BONES: o.vertex_groups.new(name=b)
    for i, w in enumerate(p["w"]):
        t = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x for _, x in t) or 1
        for b, x in t: o.vertex_groups[b].add([i], x / s, "REPLACE")
    o.parent = arm; o.modifiers.new("a", "ARMATURE").object = arm; total += len(p["f"]); print("PART", name, len(p["v"]), len(p["f"]), rs)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animations=False, export_yup=True, export_texcoords=False, export_all_influences=False)
print("TOTAL", total, os.path.getsize(OUT))
