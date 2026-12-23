"""Builds public/models/people.glb from Quaternius' CC0 "Ultimate Modular Men" and "Ultimate Modular Women" packs.
Usage: python people.py <folder holding modular_men/ and modular_women/> <output.glb>   (needs `pip install bpy`)
Keeps the parts the game uses, reduces 49 bones to 15, relaxes the hands, splits hats and hair off the heads,
and adds hats, scarves, coat tails and a monk's robe. Women's parts start with "f_" and have their own proportions. Material names are roles ("top", "skin"...) that the game recolours."""
import bpy, sys, math, os
from mathutils import Vector as V, Matrix
SRC, OUT = sys.argv[1], sys.argv[2]
MEN, WOMEN = 0.95, 0.92
BONES = ["hips", "belly", "chest", "head", "uaL", "faL", "haL", "uaR", "faR", "haR", "thL", "snL", "ftL", "thR", "snR", "ftR"]
def bone(n, x):
    side = "L" if x > 0 else "R"; n = n.split(".")[0]
    if n in ("Root", "Hips"): return "hips"
    if n == "Abdomen": return "belly"
    if n in ("Torso", "Chest", "Shoulder"): return "chest"
    if n in ("Neck", "Head"): return "head"
    return {"UpperArm": "ua", "LowerArm": "fa", "UpperLeg": "th", "LowerLeg": "sn", "Foot": "ft"}.get(n, "ha") + side

parts, rigs = {}, {}      # name -> list of (verts, normals, weights, tris-by-material)
def load(f, pack="modular_men", S=MEN):
    joints = rigs.setdefault(pack, {}); curl.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, pack, f + ".glb"))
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
        print("FLOOR", pack, lo, "JOINTS", {k: [round(x, 3) for x in v] for k, v in joints.items()})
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

suit = load("Suit"); joints = rigs["modular_men"]; work = load("Worker"); adv = load("Adventurer"); cas = load("Casual2"); pur = load("Casual"); farm = load("Farmer"); formal, wcas = load("Formal", "modular_women", WOMEN), load("Casual", "modular_women", WOMEN); fj = rigs["modular_women"]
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

keep(farm["Head"], "hat_fedora", {"Beige": "hat", "Red": "band"})
arms = {"Skin": "skin"}
keep(formal["Body"], "f_body_dress", {"LimeGreen": "top", "Gold": "trim", **arms}); keep(formal["Legs"], "f_legs_dress", {"LimeGreen": "top", **arms}); keep(formal["Feet"], "f_feet_heel", {"Red": "shoes", **arms})
keep(wcas["Body"], "f_body_shirt", {"White": "top", **arms}); keep(wcas["Legs"], "f_legs_pants", {"Orange": "pants"}); keep(wcas["Feet"], "f_feet_flat", {"Grey": "shoes", **arms})
keep(wcas["Head"], "f_head_a", {"Skin": "skin", "Hair_Brown": "brow", "Brown": "eye"}); keep(wcas["Head"], "f_hair_long", {"Hair_Blond": "hair"}); keep(formal["Head"], "f_hair_bun", {"Red": "hair"})

# ---------- made here: hats, scarves, coat tails, robe ----------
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
def ring(z, k, knit=0.0, tilt=0.0, dx=0.0):
    r = []
    for i in range(N):
        a = i / N * math.tau; b = k * (1 + (knit if i % 2 else -knit)); y = cy + 0.004 + math.sin(a) * (ry + 0.012) * b; r.append(V((math.cos(a) * (rx + 0.012) * b + dx, y, z + (y - cy) * tilt)))
    return r
B = top - 0.098      # rim height, higher at the forehead
prof = [(B + 0.004, 1.00), (B, 1.03), (B + 0.010, 1.06), (B + 0.036, 1.065), (B + 0.046, 1.04), (B + 0.046, 1.01), (B + 0.072, 1.0), (B + 0.10, 0.93), (B + 0.125, 0.77), (B + 0.142, 0.5), (B + 0.149, 0.17)]
raw("hat_beanie", [ring(z, k, 0.012 if i < 6 else 0.006, -0.30) for i, (z, k) in enumerate(prof)], "hat", lambda p: {"head": 1}, close_top=True)
on_head = lambda p: {"head": 1}
def hat(name, prof, tilt, role="hat"): raw(name, [ring(B + p[0], p[1], 0, tilt, p[2] if len(p) > 2 else 0) for p in prof], role, on_head, close_top=True)
hat("hat_helmet", [(-0.018, 1.30), (-0.022, 1.36), (-0.012, 1.37), (0.004, 1.27), (0.045, 1.24), (0.085, 1.15), (0.12, 0.93), (0.145, 0.58), (0.155, 0.2)], -0.12)
hat("hat_beret", [(0.0, 1.0), (-0.004, 1.05), (0.022, 1.07), (0.034, 1.22, 0.008), (0.058, 1.40, 0.022), (0.084, 1.40, 0.032), (0.106, 1.16, 0.034), (0.118, 0.70, 0.03), (0.122, 0.2, 0.026)], -0.34)
hat("hat_cap", [(0.0, 1.02), (-0.002, 1.07), (0.05, 1.09), (0.085, 1.02), (0.115, 0.82), (0.135, 0.5), (0.142, 0.16)], -0.16)
bill = []
for q in range(6):
    u = q / 5; bill.append([V((math.sin(t) * (rx + 0.014 + 0.004 * u) * 1.04, cy - math.cos(t) * (ry + 0.016) * 1.04 - 0.085 * u * math.cos(t) ** 0.7, B + 0.018 - 0.022 * u - 0.030 * abs(math.sin(t)) ** 2 * (0.4 + u))) for t in [(i / 14 - 0.5) * 2.3 for i in range(15)]])
raw("hat_cap", bill, "hat", on_head, open_front=1, two=True)
hat("hat_chef", [(0.0, 1.02), (0.0, 1.08), (0.10, 1.10), (0.104, 1.2), (0.135, 1.46), (0.175, 1.5), (0.215, 1.28), (0.235, 0.8), (0.24, 0.2)], -0.1)
hood = []
for q in range(13):
    t = 2.36 - q / 12 * 2.3; k = 1.0 + 0.10 * max(0, 1 - q / 2); hood.append([V((math.sin(t) * math.cos(a) * 0.132 * k, cy + 0.012 + math.cos(t) * 0.142, 1.62 + math.sin(t) * math.sin(a) * (0.150 if math.sin(a) > 0 else 0.185) * k)) for a in [i / 32 * math.tau for i in range(32)]])
raw("hat_hood", hood, "hat", on_head, close_top=True)
from mathutils.bvhtree import BVHTree
def front(src):      # how far forward the chest is at (x, z)
    t = BVHTree.FromPolygons(src[0], [vs for _, vs, _ in src[2]]); return lambda x, z: (t.ray_cast(V((x, -1, z)), V((0, 1, 0)))[0] or V((0, -0.1, 0))).y
def scarf(name, src, neck, w):
    f = front(src)
    for turn, (dz, k, tube, tilt) in enumerate([(0.0, 1.0, 0.034, 0.25), (0.036, 0.93, 0.031, -0.12)]):
        R = []
        for i in range(29):
            a = i / 28 * math.tau; c = V((math.cos(a) * w * k, neck.y - 0.004 + math.sin(a) * w * 1.02 * k, neck.z - 0.018 + dz + math.sin(a) * w * tilt)); o = V((math.cos(a), math.sin(a), 0)); R.append([c + o * (math.cos(b) * tube) + V((0, 0, math.sin(b) * tube * (1 + 0.1 * math.sin(i * 2.1)))) for b in [j / 8 * math.tau for j in range(8)]])
        raw(name, R, "scarf", lambda p: {"chest": 0.6, "head": 0.4})
    T = []
    for i in range(9): z = neck.z - 0.035 - i * 0.034; T.append([V((0.045 + i * 0.002 + (j / 4 - 0.5) * (0.062 + i * 0.002), min(f(0.045 + (j / 4 - 0.5) * 0.06, z), f(0.045, z)) - 0.016 - 0.004 * math.sin(j * 1.6 + i * 0.5), z)) for j in range(5)])
    raw(name, T, "scarf", lambda p: {"chest": 0.85, "belly": 0.15}, open_front=1, two=True)
scarf("scarf", suit["Body"], joints["Neck"], 0.088); scarf("f_scarf", formal["Body"], fj["Neck"], 0.07)
sl = [V((0, p.y - joints["UpperArm.L"].y, p.z - joints["UpperArm.L"].z)).length for p in suit["Body"][0] if 0.19 < p.x < 0.27]; ar = max(sl) + 0.004
raw("armband", [[V((x, joints["UpperArm.L"].y + math.cos(a) * ar * k, joints["UpperArm.L"].z + math.sin(a) * ar * k)) for a in [i / 20 * math.tau for i in range(20)]] for x, k in ((0.196, 0.9), (0.2, 1), (0.262, 1), (0.266, 0.9))], "armband", lambda p: {"uaL": 1})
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

rr = []
for i in range(15):      # monk's robe: closed all round, down to the ankles, with folds
    u = i / 14; z = hipz + 0.15 - u * (hipz + 0.15 - 0.075); k = 0.96 + 0.16 * min(1, u / 0.12) + 0.52 * u; rr.append([V((math.cos(a) * hx * k, my + math.sin(a) * hy * k * 1.12, z)) * 1 + V((math.cos(a), math.sin(a), 0)) * (0.013 * u * math.sin(a * 9 + 1)) for a in [q / 45 * math.tau for q in range(45)]])
def robe(p):
    l = min(1, max(0, 0.5 + p.x / 0.2)); d = min(0.9, max(0, (hipz + 0.09 - p.z) / 0.3)); s_ = min(0.8, max(0, (kneez + 0.08 - p.z) / 0.3)) * d
    return {"hips": 1 - d, "thL": (d - s_) * l, "thR": (d - s_) * (1 - l), "snL": s_ * l, "snR": s_ * (1 - l)}
raw("robe", rr, "top", robe)
raw("robe", [[V((math.cos(a) * hx * k * 1.13, my + math.sin(a) * hy * k * 1.27, hipz + 0.115 + dz)) for a in [q / 28 * math.tau for q in range(28)]] for dz, k in ((-0.016, 0.98), (-0.014, 1.04), (0.014, 1.04), (0.016, 0.98))], "rope", lambda p: {"hips": 1})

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
