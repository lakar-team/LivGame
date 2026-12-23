"""Small modelling kit used by props.py: bevelled primitives, imported assets and one .glb per pack."""
import bpy, bmesh, sys, math, os, random
from mathutils import Vector as V, Matrix as Mx
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(4)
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
    def done(s, snow=False, quiet=False):
        if snow:
            s.bm.normal_update()
            for f in s.bm.faces:
                if f.normal.z > 0.6:
                    for l in f.loops: l[s.cl] = lin(0xf0f4fa)
        me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free(); me.set_sharp_from_angle(angle=0.6); o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials.get("paint") or bpy.data.materials.new("paint")); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
        if not quiet: print("MODEL", s.name, len(me.vertices), sum(len(p.vertices) - 2 for p in me.polygons))
        return o

def srgb(c): return tuple(c[:3]) + (1,)
def load(path):
    """Triangles of a .glb as (corner positions, material name, colour)."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update(); out = []
    for o in new:
        if o.type != "MESH" or o.name.startswith("Icosphere"): continue
        nr = o.matrix_world.to_3x3()
        for p in o.data.polygons:
            m = o.material_slots[p.material_index].material; b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None); out.append(([o.matrix_world @ o.data.vertices[v].co for v in p.vertices], m.name.split(".")[0], srgb(b.inputs["Base Color"].default_value) if b else (0.5, 0.5, 0.5, 1)))
    for o in new: bpy.data.objects.remove(o)
    return out
def asset(name, path, scale=1.0, colors={}, turn=0.0, snow=False, keep=None, limit=0, centre=True, up=None):
    """Bring in a CC0 model: feet at 0, centred, scaled, recoloured by material name. snow whitens whatever faces up. limit reduces its triangles."""
    tris = load(path); P = [v for t, _, _ in tris for v in t]; lo = V([min(p[i] for p in P) for i in range(3)]); hi = V([max(p[i] for p in P) for i in range(3)]); mid = (lo + hi) / 2 if centre else V((0, 0, 0)); R = Mx.Rotation(turn, 3, "Z"); c = Model(name); cache = {}
    if isinstance(scale, tuple): scale = scale[1] / (hi - lo)[scale[0]]      # (axis, size): scale so that axis has that size
    for t, m, k in tris:
        if keep and not keep(m, t): continue
        q = []
        for v in t: w = R @ (V((v.x - mid.x, v.y - mid.y, v.z - lo.z)) * scale); key = (round(w.x, 4), round(w.y, 4), round(w.z, 4)); q.append(cache.get(key) or cache.setdefault(key, c.bm.verts.new(w)))
        try: f = c.bm.faces.new(q)
        except ValueError: continue
        f.smooth = True; f.normal_update(); h = colors.get(m, k); h = lin(h) if isinstance(h, int) else h
        if snow and f.normal.z > 0.55: h = lin(0xf0f4fa)
        for l in f.loops: l[c.cl] = h
    o = c.done(quiet=True)
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if limit and n > limit:
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = limit / n; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d"); o.data.set_sharp_from_angle(angle=0.6); n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print("MODEL", name, [round(x * scale, 2) for x in hi - lo], n); return o
def pack(path):
    """Write everything made so far to one file and start afresh."""
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_texcoords=False, export_vertex_color="ACTIVE", export_all_vertex_colors=True); print("PACK", os.path.basename(path), os.path.getsize(path)); bpy.ops.wm.read_factory_settings(use_empty=True)
