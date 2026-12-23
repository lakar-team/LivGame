"""Longshot's scenery, modelled in Blender or brought in from Quaternius' CC0 packs. Writes one .glb per pack.
Usage: python props.py <output folder> <folder holding the Quaternius packs> [pack ...]   (needs `pip install bpy`)
Units are metres, front faces -Y (+z in the game). Colours are vertex colours; white parts are tinted by the game."""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise
OUT, Q = sys.argv[1], sys.argv[2]; only = sys.argv[3:]; WD = 0xb98a58; WHITE = 0xffffff
want = lambda n: not only or n in only
out = lambda n: pack(os.path.join(OUT, n + "_raw.glb"))

def common():
    c = Model("crate"); c.box(0, 0, 0.04, 1.04, 1.04, 0.98, 0xa87848, 0.0)
    for sx in (-1, 1):
        for a in range(2):
            r = lambda x, y: (x, y) if a == 0 else (y, x)
            for x in (-0.49, 0.49): p = r(x, sx * 0.53); c.box(p[0], p[1], 0, *( (0.13, 0.05) if a == 0 else (0.05, 0.13)), 1.08, 0xc2935c, 0.008)
            for z in (0, 0.95): p = r(0, sx * 0.535); c.box(p[0], p[1], z, *((1.1, 0.05) if a == 0 else (0.05, 1.1)), 0.13, 0xc2935c, 0.008)
            q = r(0, sx * 0.53); c.box(q[0], q[1], 0.475, *((1.22, 0.035) if a == 0 else (0.035, 1.22)), 0.12, 0xb5844f, 0.006, rot=(0, 0.72, 0) if a == 0 else (0.72, 0, 0))
    for i in range(5): c.box(-0.42 + i * 0.21, 0, 1.02, 0.19, 1.08, 0.03, 0xb98a58, 0.005)
    c.done()
    c = Model("drum"); c.lathe([(0.0, 0.86), (0.27, 0.86), (0.275, 0.9), (0.3, 0.9), (0.3, 0.88), (0.288, 0.86), (0.288, 0.62), (0.3, 0.6), (0.288, 0.58), (0.288, 0.32), (0.3, 0.3), (0.288, 0.28), (0.288, 0.03), (0.3, 0.01), (0.3, 0), (0, 0)][::-1], 0xc22a1c, seg=22); c.lathe([(0.291, 0.35), (0.291, 0.55)], 0xf2c230, seg=22); c.cyl((0.15, 0, 0.86), (0.15, 0, 0.895), 0.035, 0.035, 0x8a9096, 10); c.done()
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

    items()

def harbour():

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
    c = Model("pallet")
    for i in range(6): c.box(0, -0.5 + i * 0.2, 0.12, 1.2, 0.14, 0.025, WD, 0.004)
    for x in (-0.53, 0, 0.53): c.box(x, 0, 0.0, 0.1, 1.1, 0.12, 0x9a7044, 0.004)
    c.done()
    c = Model("sacks")
    for k, (x, y, z, r) in enumerate([(-0.3, -0.25, 0.14, 0.1), (0.32, -0.25, 0.14, -0.1), (-0.3, 0.28, 0.14, 0.05), (0.32, 0.28, 0.14, 0), (0, -0.2, 0.34, 1.5), (0.05, 0.25, 0.34, 1.6), (0, 0.02, 0.53, 0.2)]): c.box(x, y, z, 0.62, 0.46, 0.2, [0xd8c8a4, 0xcdbb94, 0xe0d2b2][k % 3], 0.085, rot=(0, 0, r), seg=3)
    for i in range(6): c.box(0, -0.5 + i * 0.2, 0.12, 1.2, 0.14, 0.025, WD, 0.004)
    for x in (-0.53, 0, 0.53): c.box(x, 0, 0.0, 0.1, 1.1, 0.12, 0x9a7044, 0.004)
    c.done()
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


def items():      # held things: the right hand is the origin, pointing towards -Y
    BK, ST = 0x1b1d20, 0x5a3b22
    c = Model("i_rifle"); c.prism([(0.05, -0.02), (0.05, 0.05), (-0.22, 0.055), (-0.22, -0.01)], -0.02, 0.02, BK, 0.006); c.prism([(0.05, 0.04), (0.33, 0.02), (0.34, -0.1), (0.28, -0.09), (0.05, -0.02)], -0.018, 0.018, ST, 0.008); c.prism([(0.03, -0.01), (-0.02, -0.01), (0.0, -0.11), (0.045, -0.11)], -0.015, 0.015, ST, 0.006)
    c.prism([(-0.1, 0.0), (-0.165, 0.0), (-0.2, -0.17), (-0.13, -0.185)], -0.014, 0.014, BK, 0.004); c.box(0, -0.32, 0.0, 0.042, 0.2, 0.05, ST, 0.008); c.cyl((0, -0.4, 0.032), (0, -0.68, 0.032), 0.011, 0.01, BK, 10); c.cyl((0, -0.3, 0.06), (0, -0.48, 0.06), 0.009, 0.009, BK, 8); c.box(0, -0.62, 0.03, 0.008, 0.02, 0.05, BK, 0); c.box(0, -0.02, 0.05, 0.02, 0.05, 0.025, BK, 0.003); c.done()
    c = Model("i_sniper"); W, G = 0xd9dde0, 0x24272b; c.prism([(0.42, 0.03), (0.43, -0.1), (0.36, -0.1), (0.1, -0.05), (0.06, -0.13), (0.0, -0.12), (-0.02, -0.03), (-0.42, -0.015), (-0.44, 0.03)], -0.024, 0.024, W, 0.01); c.cyl((0, 0.05, 0.045), (0, -0.44, 0.04), 0.019, 0.017, G, 12); c.cyl((0, -0.44, 0.04), (0, -0.98, 0.04), 0.012, 0.01, G, 10); c.cyl((0, -0.96, 0.04), (0, -1.06, 0.04), 0.018, 0.018, G, 10)
    c.cyl((0, 0.1, 0.11), (0, -0.16, 0.11), 0.016, 0.016, G, 12); c.cyl((0, -0.16, 0.11), (0, -0.26, 0.11), 0.026, 0.028, G, 14); c.cyl((0, 0.1, 0.11), (0, 0.17, 0.11), 0.02, 0.022, G, 14); [c.box(0, y, 0.06, 0.02, 0.025, 0.05, G, 0.002) for y in (-0.1, 0.05)]; c.box(0, -0.12, -0.12, 0.03, 0.08, 0.09, G, 0.005); [c.box(0, -0.7 + i * 0.12, 0.024, 0.03, 0.05, 0.032, W, 0.004) for i in range(3)]; c.done()
    c = Model("i_case"); c.box(0, -0.02, -0.4, 0.12, 0.46, 0.32, 0xb9c0c7, 0.022, seg=2); c.box(0, -0.02, -0.246, 0.126, 0.466, 0.012, 0x6d747b, 0.002); [c.box(0.0, y, -0.41, 0.128, 0.05, 0.34, 0x8d959c, 0.008) for y in (-0.21, 0.17)]; [c.box(0, y, -0.095, 0.02, 0.02, 0.05, 0x2a2d30, 0.003) for y in (-0.08, 0.04)]; c.box(0, -0.02, -0.055, 0.028, 0.15, 0.024, 0x2a2d30, 0.008); [c.box(0.062, y, -0.26, 0.01, 0.045, 0.05, 0xe0c060, 0.002) for y in (-0.14, 0.1)]; c.done()
    c = Model("i_pistol"); c.box(0, -0.075, 0.012, 0.028, 0.2, 0.034, BK, 0.005); c.box(0, -0.06, -0.006, 0.024, 0.16, 0.02, 0x33373b, 0.003); c.prism([(0.02, 0.0), (-0.03, 0.0), (-0.015, -0.1), (0.035, -0.1)], -0.015, 0.015, 0x2b2320, 0.005); c.cyl((0, -0.17, 0.03), (0, -0.182, 0.03), 0.008, 0.008, 0x0a0a0a, 8); [c.cyl((0, a, b), (0, a2, b2), 0.004, 0.004, BK, 5) for a, b, a2, b2 in ((-0.03, -0.03, -0.075, -0.03), (-0.075, -0.03, -0.08, 0.0))]; c.done()
    c = Model("i_binoc")
    for s in (-1, 1): c.cyl((s * 0.034, 0.03, 0.01), (s * 0.034, -0.03, 0.01), 0.02, 0.022, BK, 14, 0.002); c.cyl((s * 0.034, -0.03, 0.01), (s * 0.042, -0.1, 0.01), 0.024, 0.034, BK, 14); c.cyl((s * 0.042, -0.1, 0.01), (s * 0.042, -0.135, 0.01), 0.034, 0.034, 0x2c3034, 14, 0.002); c.cyl((s * 0.042, -0.1352, 0.01), (s * 0.042, -0.136, 0.01), 0.028, 0.028, 0x4a3a78, 14)
    c.box(0, -0.045, -0.002, 0.05, 0.05, 0.022, BK, 0.004); c.done()
    c = Model("i_pan"); c.lathe([(0.0, -0.012), (0.115, -0.012), (0.15, 0.03), (0.155, 0.03), (0.12, -0.02), (0, -0.02)][::-1], 0x24272a, (0, -0.34, 0), 22); c.box(0, -0.09, -0.004, 0.026, 0.22, 0.016, 0x5a3b22, 0.006); c.lathe([(0.0, 0.0), (0.06, 0.0), (0.075, -0.01)], 0xe8b04a, (0.01, -0.34, 0), 12); c.done()
    c = Model("i_radio"); c.box(0, -0.03, -0.07, 0.055, 0.045, 0.18, 0x2a2f28, 0.008); c.cyl((0.016, -0.03, 0.11), (0.016, -0.03, 0.3), 0.006, 0.004, BK, 8); c.cyl((-0.014, -0.03, 0.11), (-0.014, -0.03, 0.13), 0.009, 0.009, BK, 10); [c.box(0, -0.054, 0.03 + i * 0.016, 0.036, 0.004, 0.008, BK, 0) for i in range(4)]; c.done()
    c = Model("i_phone"); c.box(0, -0.03, -0.04, 0.012, 0.072, 0.15, 0x15171a, 0.004); c.box(-0.0065, -0.03, -0.032, 0.001, 0.064, 0.134, 0x9fd0ff, 0); c.done()
    c = Model("i_broom"); c.cyl((0, -0.05, -0.92), (0, -0.05, 0.45), 0.013, 0.013, 0xb08850, 8); c.prism([(-0.02, -0.88), (-0.08, -0.88), (-0.1, -1.05), (0.0, -1.05)], -0.16, 0.16, 0xc9a227, 0.008); c.box(0, -0.05, -0.905, 0.3, 0.07, 0.04, 0x9a2f24, 0.008); c.done()
    c = Model("i_guitar")      # body outline in the y-z plane, neck along -Y
    pts = [(math.cos(t) * (0.23 + 0.0) - 0.06, math.sin(t) * (0.165 - 0.032 * math.cos(2 * t + 0.15) - 0.025 * math.cos(t) * -1)) for t in [i / 26 * math.tau for i in range(26)]]
    c.prism([(p[0], p[1]) for p in pts], -0.045, 0.045, 0xb87434, 0.008); c.cyl((0.0455, -0.1, 0), (0.047, -0.1, 0), 0.045, 0.045, 0x1a120c, 18); c.box(0.05, 0.05, -0.05, 0.012, 0.02, 0.1, 0x2a1a10, 0.002); c.box(0.052, -0.44, -0.025, 0.02, 0.5, 0.05, 0x3b2413, 0.005); c.box(0.045, -0.75, -0.035, 0.018, 0.13, 0.07, 0x2a1a10, 0.004); [c.cyl((0.064, 0.05, z), (0.062, -0.7, z * 0.8), 0.001, 0.001, 0xd8d8d0, 3) for z in (-0.017, -0.006, 0.006, 0.017)]; c.done()
    c = Model("i_glass"); c.lathe([(0.0, -0.085), (0.032, -0.085), (0.032, -0.08), (0.005, -0.075), (0.005, 0.0), (0.03, 0.03), (0.034, 0.07), (0.028, 0.1)], 0xdfe8f0, (0, -0.03, 0), 12); c.lathe([(0.0, 0.07), (0.033, 0.07), (0.029, 0.028), (0.0, 0.004)][::-1], 0xffd070, (0, -0.03, 0), 12); c.done()

# ---------- helpers for terrain ----------
def mix(a, b, t): t = max(0, min(1, t)); return tuple(x + (y - x) * t for x, y in zip(a, b))
def hill(name, h, rad, rings, seg, shape, paint, rough, seed, flat=0.0):
    """A noisy mountain, mesa or cliff. shape(u) gives the radius from bottom (0) to top (1); paint(u, slope, n) the colour."""
    c = Model(name); R = []
    for i in range(rings + 1):
        u = i / rings; ring = []
        for k in range(seg):
            a = k / seg * math.tau; d = V((math.cos(a) * 1.4, math.sin(a) * 1.4, u * 2.2 + seed)); f = noise.fractal(d, 1.0, 2.0, 4) * rough; r = rad * shape(u) * (1 + f); ring.append(c.bm.verts.new((math.cos(a) * r, math.sin(a) * r, h * u * (1 + (f * 0.35 * min(1, (1 - u) * 3) if u > 0.05 and not flat else 0)))))
        R.append(ring)
    for i in range(rings):
        for k in range(seg): c.bm.faces.new((R[i][k], R[i][(k + 1) % seg], R[i + 1][(k + 1) % seg], R[i + 1][k]))
    t = c.bm.verts.new((0, 0, max(v.co.z for v in R[-1]) + (0 if flat else h * 0.02))); [c.bm.faces.new((R[-1][k], R[-1][(k + 1) % seg], t)) for k in range(seg)]
    c.bm.normal_update()
    for f in c.bm.faces:
        p = f.calc_center_median(); q = paint(p.z / h, f.normal.z, noise.noise(p * (14 / rad)))
        for l in f.loops: l[c.cl] = q
    c.bm.to_mesh(me := bpy.data.meshes.new(name)); c.bm.free(); [setattr(p, "use_smooth", False) for p in me.polygons]; o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials.get("paint") or bpy.data.materials.new("paint")); me.color_attributes.active_color_index = me.color_attributes.render_color_index = 0; print("MODEL", name, len(me.polygons))

def town():
    B3 = os.path.join(Q, "buildings_pack_3"); dark = {"Bricks": 0x9d958f, "Dark": 0x67625f}
    def wall_of(path):
        a = {}
        for t, m, _ in load(path): a[m] = a.get(m, 0) + (t[1] - t[0]).cross(t[2] - t[0]).length
        return max(a, key=a.get)
    for name, f, k in (("house_a", "3Story_Small_Mat", 3.1), ("house_b", "4Story_Center_Mat", 3.1), ("house_c", "2Story_Wide_Mat", 3.3), ("house_d", "1Story_GableRoof_Mat", 3.0)):
        p = os.path.join(B3, f + ".glb"); w = wall_of(p); asset(name, p, k, {**dark, w: WHITE}); asset(name + "_snow", p, k, {**dark, w: WHITE}, snow=True, limit=3400)
        if name != "house_d":      # some of the windows, lit, a finger's width in front of the real ones
            o = asset(name + "_lit", p, k, {m: 0xffc878 for m in ("Glass", "Windows")}, keep=lambda m, t: m == "Glass" and noise.cell(V((round(t[0].x * 1.6), round(t[0].z * 1.1), round(t[0].y * 1.6))) + V((0.5, 0.5, 0.5))) > 0.42)
            for v in o.data.vertices: v.co += v.normal * 0.03
    c = Model("roofkit"); c.box(0, 0, 0, 2.2, 1.4, 1.2, 0x8a9096, 0.05); c.cyl((-0.5, 0, 1.2), (-0.5, 0, 1.32), 0.42, 0.42, 0x33383d, 14); c.cyl((0.55, 0, 1.2), (0.55, 0, 1.32), 0.42, 0.42, 0x33383d, 14); c.box(0, -0.72, 0.2, 1.9, 0.04, 0.8, 0x5a6066, 0.01)
    [c.beam((4 + sx * 1.0, 1 + sy * 1.0, 0), (4 + sx * 0.8, 1 + sy * 0.8, 2.4), 0.14, 0x4a3a30) for sx in (-1, 1) for sy in (-1, 1)]; c.lathe([(0, 2.4), (1.3, 2.4), (1.3, 4.6), (1.4, 4.6), (0, 5.6)], 0x7a5a42, (4, 1, 0), 18); [c.lathe([(1.32, z), (1.33, z + 0.08)], 0x33383d, (4, 1, 0), 18) for z in (2.7, 3.4, 4.1)]; c.cyl((-3, 1, 0), (-3, 1, 5), 0.05, 0.03, 0x9aa0a6, 6); [c.beam((-3.7 + i * 0.1, 1, 3.4 + i * 0.5), (-2.3 - i * 0.1, 1, 3.4 + i * 0.5), 0.04, 0x9aa0a6) for i in range(3)]; c.done()
    ST_ = os.path.join(Q, "street_pack"); asset("lamp_street", os.path.join(ST_, "Streetlight_Single.glb"), (2, 5.2), limit=900)
    car("car")
def car(name, snow=False):
    c = Model(name); y = [(-2.1, 0.36), (-2.14, 0.62), (-2.0, 0.78), (-1.1, 0.93), (-0.95, 0.96), (1.55, 1.0), (2.05, 0.93), (2.12, 0.6), (2.08, 0.34)]; c.prism(y, -0.88, 0.88, WHITE, 0.07); top = [(-0.98, 0.94), (-0.35, 1.42), (0.95, 1.45), (1.6, 0.98)]; c.prism(top, -0.72, 0.72, WHITE, 0.06)
    G = 0x1a242c; c.sheet([[(x, -0.96, 0.975) for x in (-0.64, 0.64)], [(x, -0.39, 1.405) for x in (-0.6, 0.6)]], G, 0.012); c.sheet([[(x, 1.565, 1.02) for x in (-0.62, 0.62)], [(x, 0.985, 1.425) for x in (-0.58, 0.58)]], G, 0.012)
    for sx in (-1, 1):
        for a in ([(-0.8, 0.99), (-0.33, 1.36), (0.22, 1.38), (0.22, 0.99)], [(0.3, 0.99), (0.3, 1.38), (0.9, 1.38), (1.38, 1.0)]): c.prism(a, sx * 0.722 - 0.006, sx * 0.722 + 0.006, G)
        for yy in (-1.35, 1.32): c.wheel(sx * 0.8, yy, 0.33, 0.33, 0.22)
        c.box(sx * 0.62, -2.1, 0.62, 0.34, 0.06, 0.15, 0xfff2c8, 0.02); c.box(sx * 0.66, 2.09, 0.68, 0.28, 0.05, 0.14, 0xb01c14, 0.02); c.box(sx * 0.9, -0.72, 0.98, 0.14, 0.1, 0.12, WHITE, 0.02); c.box(sx * 0.885, -0.1, 0.8, 0.02, 0.14, 0.03, 0x9aa0a6, 0)
    c.box(0, -2.12, 0.36, 1.6, 0.08, 0.14, 0x2a2d30, 0.02); c.box(0, 2.1, 0.36, 1.6, 0.08, 0.14, 0x2a2d30, 0.02); c.done(snow=snow)

def home():
    I, N = os.path.join(Q, "house_interior_pack"), os.path.join(Q, "nature_pack"); K = 0.52
    for name, f, k, col in (("bookshelf", "Bookshelf", K, {}), ("sofa_red", "Couch_Large1", 0.44, {}), ("sofa_blue", "Couch_Medium1", 0.44, {}), ("armchair", "Couch_Small1", 0.44, {}), ("chair", "Chair_2", 0.53, {}), ("stool", "Stool", 0.56, {}), ("table_oval", "Table_RoundLarge", 0.6, {}), ("table_round", "Table_RoundSmall", 0.62, {}), ("bed", "Bed_King", 0.52, {}), ("drawers", "Drawer_1", K, {}), ("nightstand", "NightStand_1", 0.6, {}), ("cupboard", "Kitchen_1Drawers", 0.56, {}), ("oven", "Kitchen_Oven", 0.56, {}), ("sink", "Kitchen_Sink", 0.56, {}), ("fridge", "Kitchen_Fridge", 0.54, {}), ("cabinet", "Kitchen_Cabinet1", 0.5, {}), ("plant_a", "Houseplant_1", 1.3, {}), ("plant_b", "Houseplant_7", 1.0, {}), ("plant_c", "Houseplant_5", 1.6, {}), ("lamp_floor", "Light_Stand1", 0.55, {}), ("lamp_ceiling", "Light_Ceiling1", 0.9, {}), ("chandelier", "Light_Chandelier", 1.0, {}), ("curtains", "Curtains_Double", (2, 2.6), {}), ("rug", "Carpet_1", 0.8, {}), ("rug_round", "Carpet_Round", 0.8, {}), ("door", "Door_1", (2, 2.15), {}), ("shelf", "Shelf_Large", K, {}), ("tvstand", "Shelf_Small1", 0.8, {})): asset(name, os.path.join(I, f + ".glb"), k, col, limit=1100)
    asset("tree_a", os.path.join(N, "CommonTree_1.glb"), (2, 5.6), limit=1800); asset("tree_b", os.path.join(N, "CommonTree_3.glb"), (2, 6.4), limit=1600); asset("bush", os.path.join(N, "Bush_1.glb"), (2, 1.0)); asset("bin", os.path.join(Q, "survival_pack", "Trashcan.glb"), (2, 1.15), limit=900)
    c = Model("books")
    x = -0.5
    while x < 0.48: w = random.uniform(0.025, 0.055); h = random.uniform(0.17, 0.25); c.box(x + w / 2, 0, 0, w * 0.94, 0.16, h, random.choice([0xb5432f, 0x2f6f9f, 0xe5b53a, 0x3f8a5a, 0x6a4a8a, 0xe8e0d0, 0x2a2d38]), 0.003); x += w
    c.done()
    c = Model("tv"); c.box(0, 0, 0.1, 1.1, 0.05, 0.64, 0x101215, 0.01); c.box(0, 0, 0, 0.4, 0.2, 0.02, 0x101215, 0.004); c.box(0, 0, 0, 0.06, 0.05, 0.12, 0x101215, 0); c.done()
    c = Model("laptop"); c.box(0, 0, 0, 0.36, 0.25, 0.018, 0x9aa0a6, 0.004); c.box(0, -0.13, 0.01, 0.36, 0.012, 0.25, 0x9aa0a6, 0.004, rot=(0.25, 0, 0)); c.done()
    c = Model("window")      # frame for an apartment window, 4.4 x 2.58, base at 0
    F = 0xe8e0d0
    for sx in (-1, 1): c.box(sx * 2.17, 0, 0, 0.09, 0.12, 2.58, F, 0.012)
    c.box(0, 0, 0, 4.42, 0.12, 0.08, F, 0.012); c.box(0, 0, 2.5, 4.42, 0.12, 0.08, F, 0.012); c.box(-1.35, 0, 0, 0.07, 0.1, 2.58, F, 0.01); c.box(1.35, 0, 0, 0.07, 0.1, 2.58, F, 0.01); [c.box(sx * 1.76, 0, 1.9, 0.78, 0.06, 0.04, F, 0.005) for sx in (-1, 1)]; c.box(0, -0.16, -0.12, 4.7, 0.42, 0.1, 0xc9bba4, 0.02); c.box(0, -0.12, 2.58, 4.7, 0.3, 0.16, 0xc9bba4, 0.03); c.box(0, -0.16, 2.58, 0.4, 0.34, 0.24, 0xd8cbb4, 0.03); c.done()
    c = Model("escape")      # one flight of a fire escape
    I_ = 0x24282c; c.box(0, 0, 0, 2.5, 1.35, 0.05, I_, 0); [c.box(-1.2 + i * 0.12, 0, 0.05, 0.02, 1.3, 0.02, 0x3a4046, 0) for i in range(21)]; [c.beam((x, -0.65, 0), (x, -0.65, 1.0), 0.03, I_) for x in [-1.22 + i * 0.244 for i in range(11)]]; c.beam((-1.24, -0.65, 1.0), (1.24, -0.65, 1.0), 0.045, I_); [c.beam((sx * 1.22, -0.65, 1.0), (sx * 1.22, 0.6, 1.0), 0.045, I_) for sx in (-1, 1)]; [c.beam((sx * 1.1, 0.6, -0.8), (sx * 1.1, -0.6, 0), 0.05, I_) for sx in (-1, 1)]
    for yy in (-0.35, 0.2): c.beam((-1.0, yy, -3.25), (0.95, yy, 0.02), 0.05, I_, 0.12); c.beam((-1.0, yy, -2.35), (0.95, yy, 0.9), 0.035, I_)
    [c.box(-0.95 + i * 0.146, -0.07, -3.15 + i * 0.25, 0.2, 0.55, 0.025, 0x3a4046, 0) for i in range(13)]; c.done()
    # roof party
    c = Model("bar"); c.box(0, 0, 0, 7, 0.8, 1.08, 0x2f1e16, 0.02); c.box(0, -0.06, 1.08, 7.3, 1.12, 0.07, 0xe8dcc4, 0.02); [c.box(-3.05 + i * 0.872, -0.415, 0.12, 0.76, 0.04, 0.8, 0x4a2f20, 0.02) for i in range(8)]; c.cyl((-3.4, -0.62, 0.22), (3.4, -0.62, 0.22), 0.03, 0.03, 0xd8a83a, 8); c.box(0, 2.55, 0, 7, 0.36, 2.8, 0x1f1620, 0.03); [c.box(sx * 3.45, 2.42, 0, 0.12, 0.5, 2.9, 0x3a2620, 0.02) for sx in (-1, 1)]; c.box(0, 2.42, 2.8, 7.2, 0.6, 0.12, 0x3a2620, 0.02)
    for k in range(2):
        for i in range(24): x = -3.15 + i * 0.27; r = random.choice([0.035, 0.045, 0.04]); h = random.uniform(0.24, 0.34); c.lathe([(r, 0), (r, h * 0.62), (r * 0.36, h * 0.78), (r * 0.36, h), (0, h)], random.choice([0x3a7d44, 0xb5732a, 0x9fc6d8, 0x7a2130, 0xe8e0c8, 0x2a3a6a]), (x, 2.26, 1.31 + k * 0.7), 8)
    [c.lathe([(0.03, 0), (0.035, 0.12)], 0xcfe0ea, (-2.6 + i * 0.5, -0.2, 1.15), 8) for i in range(9)]; c.done()
    c = Model("booth"); c.box(0, 0, 0, 3.6, 0.9, 1.1, 0x17171f, 0.06); c.box(0, 0, 1.1, 3.8, 1.05, 0.06, 0x2a2a34, 0.02); [c.cyl((sx * 0.95, 0, 1.16), (sx * 0.95, 0, 1.2), 0.3, 0.3, 0x0c0c10, 24) or c.cyl((sx * 0.95, 0, 1.2), (sx * 0.95, 0, 1.205), 0.1, 0.1, 0xd23a6b, 16) for sx in (-1, 1)]; c.box(0, 0, 1.16, 0.6, 0.5, 0.08, 0x33333e, 0.01); [c.cyl((-0.2 + i * 0.1, -0.1 + j * 0.12, 1.24), (-0.2 + i * 0.1, -0.1 + j * 0.12, 1.27), 0.02, 0.018, 0xc0c4cc, 6) for i in range(5) for j in range(3)]
    for sx in (-1, 1): c.box(sx * 2.6, 0.4, 0, 0.9, 0.75, 1.95, 0x121218, 0.03); c.cyl((sx * 2.6, 0.02, 0.6), (sx * 2.6, -0.02, 0.6), 0.34, 0.32, 0x2c2c36, 20); c.cyl((sx * 2.6, -0.02, 0.6), (sx * 2.6, -0.03, 0.6), 0.12, 0.05, 0x55555f, 14); c.cyl((sx * 2.6, 0.02, 1.35), (sx * 2.6, -0.02, 1.35), 0.24, 0.22, 0x2c2c36, 18)
    c.done()
    c = Model("hightable"); c.lathe([(0.26, 0), (0.26, 0.03), (0.04, 0.06), (0.035, 1.02), (0.2, 1.04), (0.42, 1.05), (0.43, 1.09), (0, 1.09)], 0x9aa0ad, seg=22); c.lathe([(0.0, 1.095), (0.43, 1.095)][::-1], 0xe8dcc4, seg=22); c.lathe([(0.04, 1.09), (0.05, 1.14), (0.03, 1.19)], 0xcfe0ea, seg=10); c.done()
    c = Model("lounger"); c.box(0, 0.25, 0.22, 0.75, 1.4, 0.07, 0xb08a5a, 0.015); c.box(0, 0.25, 0.29, 0.7, 1.35, 0.1, 0xf4f0e8, 0.04, seg=2); c.box(0, -0.72, 0.3, 0.7, 0.75, 0.1, 0xf4f0e8, 0.04, rot=(-0.6, 0, 0), seg=2); c.box(0, -0.98, 0.62, 0.5, 0.18, 0.1, 0x2fa0a8, 0.04, rot=(-0.6, 0, 0), seg=2); [c.box(sx * 0.32, y, 0, 0.06, 0.06, 0.24, 0xb08a5a, 0.005) for sx in (-1, 1) for y in (-0.4, 0.85)]; c.done()
    c = Model("parasol"); c.lathe([(0.3, 0), (0.3, 0.08), (0.03, 0.1), (0.025, 2.5)], 0xb08a5a, seg=12)
    for i in range(8):
        a, b = i / 8 * math.tau, (i + 1) / 8 * math.tau; bm = bmesh.new(); f = [bm.verts.new(p) for p in ((0, 0, 2.62), (math.cos(a) * 1.6, math.sin(a) * 1.6, 2.1), (math.cos(b) * 1.6, math.sin(b) * 1.6, 2.1))]; bm.faces.new(f); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02); c.add(bm, 0xf4f0e8 if i % 2 else 0x2fa0a8)
    c.done()
    c = Model("planter"); c.box(0, 0, 0, 1.2, 1.2, 0.72, 0x3a3e48, 0.04); c.box(0, 0, 0.66, 1.06, 1.06, 0.07, 0x3a2a20, 0); c.done()
    c = Model("hut"); c.box(0, 0, 0, 3, 2, 2.9, 0x4a4e5c, 0.03); c.box(0, 0, 2.9, 3.3, 2.3, 0.14, 0x2c2f38, 0.03); c.box(0, -1.0, 0, 1.6, 0.1, 2.45, 0x2c2f38, 0.02); c.box(0, -1.25, 2.55, 2.0, 0.7, 0.08, 0x2c2f38, 0.02); c.done()
    c = Model("rail_glass"); c.box(0, 0, 0, 0.07, 0.07, 1.05, 0xc8ccd6, 0.01); c.box(1, 0, 1.03, 2.0, 0.08, 0.05, 0xd8dbe4, 0.012); c.box(1, 0, 0.06, 1.9, 0.03, 0.04, 0xaeb2c0, 0); c.done()

def abbey():
    PL, ST, SD, TL = 0xe2d6bd, 0xbfae92, 0xa39274, 0xb4583c
    c = Model("abbey"); B = lambda x, y, z, w, h, d, col, bev=0.04, **k: c.box(x, -z, y, w, d, h, col, bev, **k)
    def stones(x, y, z, w, h):      # rows of rough blocks on a wall that faces the player
        n = int(h / 0.62)
        for j in range(n):
            q = x - w / 2 + (0.0 if j % 2 else -0.5)
            while q < x + w / 2:
                l = random.uniform(0.9, 1.7); a, b = max(q, x - w / 2), min(q + l, x + w / 2); q += l
                if b - a > 0.25 and random.random() < 0.3: k = random.choice([0xc6b699, 0xb5a588, 0xa99a7e, 0xd0c1a4]); B((a + b) / 2, y + j * 0.62 + 0.03, z + 0.015, b - a - 0.05, 0.56, 0.08, k, 0.02)
    def terrace(x, y, z, w, h, d): B(x, y, z, w, h, d, ST, 0.08); stones(x, y, z + d / 2, w, h - 0.3); B(x, y + h - 0.22, z, w + 0.3, 0.22, d + 0.3, 0xcdbd9f, 0.04); [B(x - w / 2 + 2 + i * (w - 4) / max(1, int(w / 9)), y, z + d / 2 + 0.35, 1.1, h * 0.82, 0.8, SD, 0.12) for i in range(int(w / 9) + 1)]
    terrace(0, 28, 2, 66, 4, 24); terrace(0, 32, -13, 62, 4, 14); terrace(-13, 36, -22, 40, 4, 14)
    def paving(x0, x1, y, z0, z1):
        x = x0
        while x < x1:
            z = z0
            while z < z1: B(x + 0.7, y - 0.02, z + 0.7, 1.34, 0.035, 1.34, random.choice([0xcbbda2, 0xc0b194, 0xd3c6ac, 0xb8a98c]), 0); z += 1.4
            x += 1.4
    paving(-32, 32, 32, 3.5, 13); paving(-30, 30, 36, -12.4, -7); paving(-32, 6, 40, -19.8, -15.8)
    def wall(x, y, z, w):
        B(x, y, z, w, 0.55, 0.45, 0xc9baa0, 0.03)
        for i in range(int(w / 1.2)): B(x - w / 2 + 0.4 + i * 1.2, y + 0.55, z, 0.62, 0.3, 0.47, 0xd3c5aa, 0.04)
    wall(-21, 32, 13.6, 22); wall(20, 32, 13.6, 24); wall(-20, 36, -6.3, 20); wall(14, 36, -6.3, 30)
    def arch(x, y, z, w, h, frame=0xcdbd9f, fill=0x2c2a28, door=False):      # an arched opening on a wall facing the player
        pts = [(x - w / 2, y), (x - w / 2, y + h - w / 2)] + [(x - math.cos(t) * w / 2, y + h - w / 2 + math.sin(t) * w / 2) for t in [i / 8 * math.pi for i in range(1, 8)]] + [(x + w / 2, y + h - w / 2), (x + w / 2, y)]
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((p[0], -z - 0.02, p[1])) for p in pts]); bmesh.ops.solidify(bm, geom=[f], thickness=0.03); c.add(bm, 0x6a4a30 if door else fill)
        e = 0.11
        for a, b in zip(pts, pts[1:]): c.beam((a[0], -z - 0.05, a[1]), (b[0], -z - 0.05, b[1]), 0.12, frame, e * 1.6)
        B(x, y - 0.12, z + 0.08, w + 0.45, 0.14, 0.26, frame, 0.02)
        if not door and w > 0.5: B(x, y, z + 0.03, 0.05, h - 0.05, 0.03, 0x6a4a30, 0); B(x, y + h * 0.5, z + 0.03, w, 0.05, 0.03, 0x6a4a30, 0); [B(x + s * (w / 2 + 0.24), y, z + 0.05, 0.32, h - w * 0.35, 0.06, 0x4f7f8a, 0.015) for s in (-1, 1)]
    def tiles(x, y, z, w, d, rise, over=0.45):      # hipped roof with rows of tiles
        w, d = w + over * 2, d + over * 2; rd = max(0.2, w - d) / 2; rows = 6
        for side in range(4):
            along = w if side % 2 == 0 else d; n = int(along / 0.5)
            for j in range(rows):
                t0, t1 = j / rows, (j + 1) / rows
                def P(s, t):
                    hx = w / 2 + (rd - w / 2) * t; hz = d / 2 * (1 - t)
                    if side == 0: return (x + s * hx, z + hz)
                    if side == 2: return (x - s * hx, z - hz)
                    if side == 1: return (x + hx, z - s * hz)
                    return (x - hx, z + s * hz)
                A, B_ = [], []
                for i in range(n * 2 + 1):
                    s = i / (n * 2) * 2 - 1; bump = 0.07 if i % 2 else 0.0; p, q = P(s, t0), P(s, t1); A.append((p[0], -p[1], y + rise * t0 + bump + 0.05)); B_.append((q[0], -q[1], y + rise * t1 + bump))
                c.sheet([A, B_], [TL, 0xa84f36, 0xbd6446][(j * 7 + side) % 3])
        c.beam((x - rd, -z, y + rise + 0.04), (x + rd, -z, y + rise + 0.04), 0.2, 0x9a4630); B(x, y - 0.12, z, w - 0.25, 0.14, d - 0.25, 0x6a4a30, 0.02)
    def house(x, y, z, w, h, d, dome=False):
        B(x, y, z, w, h, d, PL, 0.05); B(x, y, z, w + 0.16, 0.7, d + 0.16, SD, 0.04); [B(x + s * (w / 2 - 0.16), y + 0.7 + i * 0.52, z + d / 2 - 0.12, 0.5 if i % 2 else 0.36, 0.46, 0.34, 0xcdbd9f, 0.03) for s in (-1, 1) for i in range(int((h - 1) / 0.52))]; n = int(w / 2.2)
        for i in range(n):
            a = x - w / 2 + 1.1 + i * 2.2
            if i == n // 2: arch(a, y + 0.05, z + d / 2 + 0.11, 1.15, 2.2, door=True)
            else: arch(a, y + h * 0.42, z + d / 2, 0.72, 1.45)
        if dome:
            B(x, y + h, z, w + 0.4, 0.3, d + 0.4, 0xcdbd9f, 0.05); c.lathe([(3.35, h + 0.3), (3.35, h + 0.5), (3.15, h + 0.55), (3.15, h + 1.7), (3.4, h + 1.8), (3.4, h + 1.95)], PL, (x, -z, y), 32)
            for i in range(16): a = i / 16 * math.tau; c.beam((x + math.cos(a) * 3.17, -z + math.sin(a) * 3.17, y + h + 0.75), (x + math.cos(a) * 3.17, -z + math.sin(a) * 3.17, y + h + 1.55), 0.42, 0x2c2a28, 0.1)
            for i in range(24):
                a, b = i / 24 * math.tau, (i + 1) / 24 * math.tau; bm = bmesh.new(); g = [[bm.verts.new((x + math.cos(t) * math.cos(e) * 3.3, -z + math.sin(t) * math.cos(e) * 3.3, y + h + 1.95 + math.sin(e) * 3.3)) for t in (a, b)] for e in [k / 9 * 1.5 for k in range(10)]]; [bm.faces.new((p[0], p[1], q[1], q[0])) for p, q in zip(g, g[1:])]; c.add(bm, 0x4f8490 if i % 2 else 0x457683)
            c.lathe([(0.35, h + 5.2), (0.4, h + 5.5), (0.1, h + 5.8), (0.16, h + 6.0), (0.03, h + 6.2), (0.03, h + 6.9)], 0xe6c04a, (x, -z, y), 12); B(x, y + h + 6.55, z, 0.42, 0.07, 0.07, 0xe6c04a, 0)
        else: tiles(x, y + h + 0.1, z, w, d, 2.0)
    house(-25, 36, -14, 10, 5, 6); house(16, 36, -15.4, 13, 6, 7, True); house(-22, 40, -24, 12, 5.5, 6); house(27, 36, -14, 7, 4.4, 5); house(-27, 32, -2, 7, 4, 5)
    for i in range(10): B(2, 32 + i * 0.4, -3.6 - i * 0.26, 4, 0.4, 3 - i * 0.2, 0xd3c5aa, 0.03); B(-6, 36 + i * 0.4, -12.4 - i * 0.26, 3, 0.4, 3 - i * 0.2, 0xd3c5aa, 0.03)
    tx, tz = 4, -19; B(tx, 36, tz, 6, 13, 6, PL, 0.06); B(tx, 36, tz, 6.4, 1.2, 6.4, SD, 0.06); [B(tx, 36 + y_, tz, 6.35, 0.28, 6.35, 0xcdbd9f, 0.05) for y_ in (4.2, 9.0, 12.85)]
    for s in (-1, 1):
        for i in range(20): B(tx + s * 2.82, 37.2 + i * 0.58, tz + 2.84, 0.62 if i % 2 else 0.42, 0.52, 0.42, 0xcdbd9f, 0.03)
        for t in (-1, 1): B(tx + s * 2.6, 49, tz + t * 2.6, 0.9, 4.6, 0.9, PL, 0.05); B(tx + s * 2.6, 52.0, tz + t * 2.6, 1.1, 0.2, 1.1, 0xcdbd9f, 0.03)
        [c.beam((tx - math.cos(a) * 2.1, -(tz + s * 2.6), 51.5 + math.sin(a) * 2.0), (tx - math.cos(b) * 2.1, -(tz + s * 2.6), 51.5 + math.sin(b) * 2.0), 0.85, 0xcdbd9f, 0.35) for a, b in [(i / 10 * math.pi, (i + 1) / 10 * math.pi) for i in range(10)]]
    B(tx, 53.6, tz, 7.0, 0.5, 7.0, 0xcdbd9f, 0.08); tiles(tx, 54.1, tz, 6, 6, 4.4); c.cyl((tx, -tz, 58.4), (tx, -tz, 60.2), 0.05, 0.04, 0xe6c04a, 6); B(tx, 59.5, tz, 0.7, 0.08, 0.08, 0xe6c04a, 0); arch(tx, 45.8, tz + 3.0, 1.1, 2.4); arch(tx, 36.1, tz + 3.23, 1.8, 3.2, door=True)
    c.cyl((tx, -(tz + 2.98), 42.2), (tx, -(tz + 3.08), 42.2), 1.15, 1.15, 0xcdbd9f, 28); c.cyl((tx, -(tz + 3.08), 42.2), (tx, -(tz + 3.12), 42.2), 0.98, 0.98, 0xf4efe0, 28); [c.beam((tx + math.sin(a) * 0.76, -(tz + 3.14), 42.2 + math.cos(a) * 0.76), (tx + math.sin(a) * 0.9, -(tz + 3.14), 42.2 + math.cos(a) * 0.9), 0.05, 0x22201e) for a in [i / 12 * math.tau for i in range(12)]]; c.beam((tx, -(tz + 3.15), 42.2), (tx, -(tz + 3.15), 42.95), 0.07, 0x22201e, 0.03); c.beam((tx, -(tz + 3.15), 42.2), (tx - 0.42, -(tz + 3.15), 42.45), 0.08, 0x22201e, 0.03)
    c.lathe([(1.75, 32), (1.75, 32.15), (1.5, 32.2), (1.5, 32.7), (1.72, 32.76), (1.72, 32.9), (1.4, 32.9), (1.35, 32.6)], 0xcdbd9f, (2, -6, 0), 24); c.lathe([(0, 32.78), (1.4, 32.78)][::-1], 0x5ab0c8, (2, -6, 0), 24); c.lathe([(0.22, 32.7), (0.16, 33.4), (0.6, 33.6), (0.66, 33.72), (0.1, 33.66), (0.12, 34.0), (0, 34.1)], 0xcdbd9f, (2, -6, 0), 16)
    c.cyl((20, -1, 32), (20, -1, 39), 0.07, 0.05, 0x3a3630, 8); fl = [[(20.05 + i * 0.21, -1 + math.sin(i * 0.9) * 0.14 * i / 10, 37.4 + j * 1.3 - 0.1 * i / 10) for i in range(11)] for j in (0, 0.33, 0.67, 1)]; [c.sheet(fl[j:j + 2], k, 0.02) for j, k in enumerate((0x1a1a1a, 0xb3151f, 0x1a1a1a))]
    c.done()
    N = os.path.join(Q, "nature_pack")
    def rockp(u, s, n): return mix(lin(0x7c7365), lin(0xa89b84), 0.5 + n * 0.9 + 0.15 * math.sin(u * 40)) if s < 0.72 else mix(lin(0x66773f), lin(0x7f8a50), 0.5 + n)
    hill("crag", 71, 74, 16, 56, lambda u: 1.0 - 0.32 * u ** 0.8, rockp, 0.16, 3.1, flat=1)
    for i in range(3): hill(f"peak_{i}", 1, 0.62, 13, 34, lambda u: (1 - u) ** (1.05 + 0.15 * i) + 0.012, lambda u, s, n: lin(0xf4f8fc) if u > 0.56 + n * 0.22 and s > 0.28 else mix(lin(0x6f7c86), lin(0x94a0a8), 0.5 + n), 0.42, 7.7 * i + 1)
    hill("foothill", 1, 0.9, 9, 30, lambda u: (1 - u ** 1.5) ** 0.8 + 0.02, lambda u, s, n: mix(lin(0x52683f), lin(0x74845a), 0.5 + n), 0.35, 21)
    asset("pine_a", os.path.join(N, "PineTree_1.glb"), (2, 1), limit=900); asset("pine_b", os.path.join(N, "PineTree_3.glb"), (2, 1), limit=1000); asset("olive", os.path.join(N, "CommonTree_1.glb"), (2, 3.4), {}, limit=1500); asset("pot", os.path.join(Q, "house_interior_pack", "Houseplant_5.glb"), 2.0, {"Black": 0xb4583c, "DarkGrey": 0xb4583c}); asset("bell", os.path.join(Q, "medieval_village_pack", "Bell.glb"), (0, 2.3), limit=1500); asset("bench", os.path.join(Q, "medieval_village_pack", "Bench_1.glb"), 2.6)
    c = Model("ammo"); c.box(0, 0, 0, 1.0, 0.7, 0.62, 0x59663a, 0.03); [c.box(x, 0, 0, 0.09, 0.74, 0.66, 0x46502f, 0.012) for x in (-0.36, 0.36)]; c.box(0, 0, 0.44, 1.04, 0.74, 0.04, 0x46502f, 0.01); [c.box(s * 0.53, 0, 0.3, 0.04, 0.24, 0.05, 0x9a8a5a, 0.01) for s in (-1, 1)]; c.done()

def rail():
    LT, DK, ST = 0xd2ac84, 0xb08a62, 0xc29b73
    c = Model("arch"); T = 22.6; R = 7.5; yc = T - 8.9 + 1.4      # one pier with half an arch on either side, 18 m long, track bed at 24
    yc = 15.1
    for j in range(9):
        h = (T - 2) / 9; c.box(0, 0, 2 + j * h, 3.0, 4.0, h - 0.04, [0xc09870, 0xb8906a, 0xc8a27c][j * 5 % 3], 0.07)
        [c.box(-0.75 + (0.75 if j % 2 else 0) + i * 1.5, s * 2.0, 2 + j * h + 0.04, 1.44 if j % 2 == 0 else 1.4, 0.1, h - 0.1, random.choice([0xc9a27a, 0xbb946d, 0xd2ac84]), 0.03) for i in range(2) for s in (-1, 1) if abs(-0.75 + (0.75 if j % 2 else 0) + i * 1.5) < 0.8]
    c.box(0, 0, 0, 4.0, 5.0, 2.0, DK, 0.12); c.box(0, 0, 14.6, 3.5, 4.5, 0.5, LT, 0.08)
    for sx in (-1, 1):
        for s in (-1, 1):      # spandrel panel and a ring of wedge stones
            pts = [(sx * 9, T)] + [(sx * 9 - sx * math.sin(t) * R, yc + math.cos(t) * R) for t in [i / 12 * math.pi / 2 for i in range(13)]] + [(sx * 1.5, T)]
            bm = bmesh.new(); f = bm.faces.new([bm.verts.new((p[0], s * 1.8, p[1])) for p in pts]); bmesh.ops.triangulate(bm, faces=[f]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); [fc.normal_flip() for fc in bm.faces if fc.normal.y * s < 0]; c.add(bm, ST)
        for i in range(9):
            t = (i + 0.5) / 9 * math.pi / 2; p = V((sx * 9 - sx * math.sin(t) * (R + 0.35), 0, yc + math.cos(t) * (R + 0.35))); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Mx.Diagonal((R * math.pi / 2 / 9 + 0.05, 3.9, 0.7, 1))); c.add(bm, [LT, 0xc49d74][i % 2], Mx.Translation(p) @ Mx.Rotation(-sx * t, 4, "Y"), 0.05)
    c.box(0, 0, T, 18, 4.6, 1.2, ST, 0.02); c.box(0, 0, T + 0.95, 18, 4.9, 0.25, LT, 0.03); [c.box(-8.4 + i * 1.2, s * 2.42, T + 0.5, 0.4, 0.35, 0.45, LT, 0.04) for i in range(15) for s in (-1, 1)]
    for s in (-1, 1): c.box(0, s * 2.25, T + 1.2, 18, 0.3, 0.42, 0xc09870, 0.02); c.box(0, s * 2.25, T + 1.62, 18, 0.42, 0.12, LT, 0.03); [c.box(x, s * 2.25, T + 1.2, 0.6, 0.45, 0.66, LT, 0.05) for x in (-9, 0)]
    c.box(0, 0, T + 1.35, 18, 3.6, 0.08, 0x8a7a68, 0); [c.box(-8.7 + i * 1.2 * 0.75, 0, T + 1.42, 0.3, 2.5, 0.12, 0x5a4030, 0.015) for i in range(20)]; [c.box(0, s * 0.72, T + 1.54, 18, 0.07, 0.14, 0x6a625c, 0) for s in (-1, 1)]; c.done()
    def car(name, col, deck=0x7a5236):      # chassis, 9 m long along x, rail top at 0
        c = Model(name)
        for a in (-2.65, 2.65):
            c.box(a, 0, 0.3, 2.3, 1.2, 0.3, 0x35322f, 0.03)
            for w in (-0.55, 0.55):
                for s in (-1, 1): c.cyl((a + w, s * 0.68, 0.43), (a + w, s * 0.8, 0.43), 0.42, 0.42, 0x2a2725, 20, 0.02); c.cyl((a + w, s * 0.8, 0.43), (a + w, s * 0.83, 0.43), 0.3, 0.12, 0x6a5a4c, 16)
                c.cyl((a + w, -0.7, 0.43), (a + w, 0.7, 0.43), 0.06, 0.06, 0x55504a, 8)
            for s in (-1, 1): c.box(a, s * 0.9, 0.36, 1.9, 0.1, 0.2, 0x3f3a36, 0.02)
        c.box(0, 0, 0.58, 9, 1.9, 0.3, 0x3a3532, 0.03); [c.box(s * 4.85, 0, 0.62, 0.8, 0.22, 0.18, 0x2a2725, 0.03) for s in (-1, 1)]; [c.beam((-1.6, s * 0.9, 0.3), (1.6, s * 0.9, 0.3), 0.05, 0x55504a) for s in (-1, 1)]; [c.beam((x * 1.6, s * 0.9, 0.3), (x * 2.6, s * 0.9, 0.6), 0.05, 0x55504a) for s in (-1, 1) for x in (-1, 1)]
        if deck: [c.box(-4.36 + i * 0.485, 0, 0.88, 0.46, 2.8, 0.22, random.choice([deck, deck, 0x8a6244, 0x6a4630]), 0.015) for i in range(19)]
        return c
    c = car("flatcar", 0); [c.box(x, s * 1.44, 0.84, 0.12, 0.1, 0.42, 0x4a4642, 0.01) for x in (-4, -2, 0, 2, 4) for s in (-1, 1)]; c.done()
    c = car("boxcar", 0); R_ = 0x9a4a30
    def planks(x0, x1, y, z0, z1, s):
        n = int((x1 - x0) / 0.24); [c.box(x0 + (i + 0.5) * (x1 - x0) / n, y, z0, (x1 - x0) / n - 0.012, 0.09, z1 - z0, random.choice([R_, R_, 0x8c422a, 0xa65436]), 0.01) for i in range(n)]
        [c.box((x0 + x1) / 2, y + s * 0.06, z, x1 - x0, 0.05, 0.14, 0x6a3222, 0.01) for z in (z0, z1 - 0.14)]
    planks(-4.5, 4.5, 1.3, 1.1, 3.7, 1); planks(-4.5, -2.1, -1.3, 1.1, 3.7, -1); planks(2.1, 4.5, -1.3, 1.1, 3.7, -1); planks(-2.1 - 2.2, -2.1, -1.42, 1.2, 3.55, -1); [c.box(s * 4.45, 0, 1.1, 0.12, 2.6, 2.6, R_, 0.02) for s in (-1, 1)]; c.beam((-4.5, -1.46, 3.66), (2.3, -1.46, 3.66), 0.07, 0x3a3532)
    c.prism([(-1.55, 3.7), (-1.55, 3.78), (-0.8, 3.93), (0.8, 3.93), (1.55, 3.78), (1.55, 3.7)], -4.65, 4.65, 0x6a645e, 0.01); c.box(0, 0, 3.92, 9.2, 0.6, 0.05, 0x8a6a4a, 0.01); [c.beam((s * 4.55, -0.9 + j * 0.45, 1.3 + i * 0.4), (s * 4.55, -0.45 + j * 0.45, 1.3 + i * 0.4), 0.04, 0x3a3532) for s in (-1, 1) for i in range(6) for j in (0,)]; c.done()
    c = car("gondola", 0, None); BL = 0x3f5468; c.box(0, 0, 0.88, 9, 2.7, 0.15, BL, 0.02); [c.box(0, s * 1.32, 1.0, 9, 0.08, 1.4, BL, 0.01) for s in (-1, 1)]; [c.box(s * 4.45, 0, 1.0, 0.08, 2.7, 1.4, BL, 0.01) for s in (-1, 1)]; [c.box(-4.2 + i * 1.2, s * 1.39, 0.95, 0.12, 0.09, 1.45, 0x334658, 0.015) for i in range(8) for s in (-1, 1)]; [c.box(0, s * 1.34, 2.36, 9.1, 0.16, 0.1, 0x334658, 0.02) for s in (-1, 1)]
    for i in range(46): r = random.uniform(0.22, 0.42); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r); c.add(bm, random.choice([0x1c1b1e, 0x27262a, 0x141316]), Mx.Translation((random.uniform(-4.1, 4.1), random.uniform(-1, 1), 2.15 + random.uniform(0, 0.35))) @ Mx.Rotation(random.random() * 6, 4, "X") @ Mx.Diagonal((1, 0.8, 0.8, 1)))
    c.done()
    c = car("caboose", 0); CR = 0xa8341f; x0 = -1.2
    for s in (-1, 1):
        n = 24; [c.box(x0 - 2.8 + (i + 0.5) * 5.6 / n, s * 1.27, 1.1, 5.6 / n - 0.012, 0.09, 2.4, random.choice([CR, CR, 0x9a2e1c, 0xb23c26]), 0.01) for i in range(n)]
        for a in (-1.6, 0.3): c.box(x0 + a, s * 1.33, 2.0, 1.05, 0.06, 0.95, 0xe8d8b0, 0.02); c.box(x0 + a, s * 1.35, 2.08, 0.86, 0.06, 0.78, 0xffd890, 0.005); c.box(x0 + a, s * 1.385, 2.08, 0.05, 0.02, 0.78, 0xe8d8b0, 0); c.box(x0 + a, s * 1.385, 2.45, 0.86, 0.02, 0.05, 0xe8d8b0, 0)
        c.box(x0, s * 1.33, 1.05, 5.7, 0.06, 0.14, 0xe8d8b0, 0.01)
    [c.box(x0 + s * 2.78, 0, 1.1, 0.09, 2.6, 2.4, CR, 0.01) for s in (-1, 1)]; c.box(x0 + 2.84, 0, 1.1, 0.05, 0.8, 1.95, 0x5a2a1c, 0.01); c.prism([(-1.6, 3.5), (-1.6, 3.6), (-0.8, 3.76), (0.8, 3.76), (1.6, 3.6), (1.6, 3.5)], x0 - 3.2, x0 + 3.2, 0x4a3a32, 0.01); c.box(x0 - 0.6, 0, 3.7, 2.0, 1.6, 0.7, CR, 0.03); c.box(x0 - 0.6, 0, 4.4, 2.3, 1.9, 0.1, 0x4a3a32, 0.03); [c.box(x0 - 0.6 + a, -0.82, 3.85, 0.6, 0.04, 0.4, 0xffd890, 0.01) for a in (-0.45, 0.45)]; c.cyl((x0 + 1.8, 0.6, 3.6), (x0 + 1.8, 0.6, 4.5), 0.1, 0.1, 0x2a2725, 10)
    [c.beam((x, -1.3, 1.1), (x, -1.3, 2.05), 0.05, 0xe8d8b0) for x in (4.42, 3.0)]; [c.beam((4.42, y, 1.1), (4.42, y, 2.05), 0.05, 0x2a2725) for y in (-0.8, -0.3, 0.3, 0.8, 1.3)]; c.beam((4.42, -1.3, 2.05), (4.42, 1.3, 2.05), 0.06, 0xe8d8b0); c.done()
    c = Model("loco"); G, BR, K = 0x1f4538, 0xd8a83a, 0x1a1c1e      # same length and origin as the wagons, front towards +x
    for x, r in ((-2.9, 0.62), (-1.45, 0.62), (0.0, 0.62), (2.2, 0.36), (3.4, 0.36)):
        for s in (-1, 1):
            c.cyl((x, s * 0.68, r), (x, s * 0.82, r), r, r, 0x8a2a1c, 24, 0.02); c.cyl((x, s * 0.82, r), (x, s * 0.84, r), r * 0.98, r * 0.98, K, 24); c.cyl((x, s * 0.84, r), (x, s * 0.86, r), r * 0.8, r * 0.8, 0x8a2a1c, 24); c.cyl((x, s * 0.84, r), (x, s * 0.92, r), r * 0.2, r * 0.18, BR, 10); [c.beam((x, s * 0.87, r), (x + math.cos(a) * r * 0.82, s * 0.87, r + math.sin(a) * r * 0.82), 0.05, K) for a in [i / 8 * math.tau for i in range(8)]]
    for s in (-1, 1): c.box(-1.45, s * 0.97, 0.52, 3.2, 0.06, 0.12, 0xc0c4c8, 0.01); c.beam((-0.2, s * 0.99, 0.6), (2.6, s * 0.99, 0.72), 0.08, 0xc0c4c8); c.box(2.75, s * 0.95, 0.5, 1.0, 0.5, 0.52, K, 0.06); c.box(2.75, s * 1.2, 0.56, 0.8, 0.04, 0.4, BR, 0.01); c.box(1.0, s * 1.15, 1.3, 6.2, 0.5, 0.08, 0x6a2a1c, 0.01)
    c.box(0, 0, 0.75, 8.8, 1.3, 0.5, K, 0.04); c.cyl((-1.8, 0, 2.15), (3.3, 0, 2.15), 0.95, 0.95, G, 32); c.cyl((3.3, 0, 2.15), (4.3, 0, 2.15), 1.0, 1.0, K, 32, 0.03); c.cyl((4.3, 0, 2.15), (4.42, 0, 2.15), 0.86, 0.7, K, 28); c.cyl((4.42, 0, 2.15), (4.48, 0, 2.15), 0.2, 0.16, BR, 14); [c.cyl((x, 0, 2.15), (x + 0.09, 0, 2.15), 0.975, 0.975, BR, 32) for x in (-1.2, 0.0, 1.2, 2.4, 3.25)]
    c.lathe([(0.3, 3.0), (0.26, 3.4), (0.3, 3.9), (0.52, 4.3), (0.52, 4.4), (0.4, 4.4)], K, (3.8, 0, 0), 20); c.lathe([(0.53, 4.28), (0.54, 4.34)], BR, (3.8, 0, 0), 20); c.lathe([(0.5, 2.9), (0.46, 3.2), (0.3, 3.5), (0.0, 3.6)], BR, (1.5, 0, 0), 20); c.lathe([(0.42, 2.9), (0.4, 3.25), (0.2, 3.45), (0, 3.5)], G, (-0.3, 0, 0), 18); c.box(2.6, 0, 3.05, 0.1, 0.5, 0.5, K, 0.02); c.lathe([(0.22, 3.2), (0.17, 3.42), (0.08, 3.52), (0, 3.54)], BR, (2.6, 0, 0), 14)
    c.box(4.1, 0, 3.05, 0.4, 0.42, 0.44, K, 0.03); c.cyl((4.3, 0, 3.27), (4.38, 0, 3.27), 0.19, 0.19, 0xffe9a8, 16); c.box(4.5, 0, 0.75, 0.2, 2.5, 0.35, 0x8a2a1c, 0.03)
    [c.beam((4.55, y, 0.75), (5.35, y * 0.25, 0.12), 0.07, 0x8a2a1c) for y in [-1.1 + i * 0.22 for i in range(11)]]; c.beam((4.55, -1.15, 0.72), (4.55, 1.15, 0.72), 0.1, K); c.beam((4.6, -1.15, 0.14), (5.35, 0, 0.14), 0.09, K); c.beam((4.6, 1.15, 0.14), (5.35, 0, 0.14), 0.09, K)
    c.box(-3, 0, 0.9, 2.7, 2.7, 0.14, 0x4a3a30, 0.02); [c.box(-3, s * 1.32, 1.04, 2.6, 0.08, 1.16, 0x9a2f24, 0.02) for s in (-1, 1)]; c.box(-1.75, 0, 1.04, 0.1, 2.6, 1.2, 0x9a2f24, 0.02); [c.box(-3 + a * 1.2, s * 1.27, 2.2, 0.14, 0.14, 1.12, 0x9a2f24, 0.02) for a in (-1, 1) for s in (-1, 1)]; c.prism([(-1.55, 3.3), (-1.55, 3.4), (-0.8, 3.56), (0.8, 3.56), (1.55, 3.4), (1.55, 3.3)], -4.55, -1.45, 0x9a2f24, 0.02); [c.box(-3, s * 1.365, 1.5, 1.6, 0.02, 0.34, BR, 0.005) for s in (-1, 1)]; [c.cyl((-1.7, y, z), (-1.66, y, z), 0.1, 0.1, 0xe8e0d0, 10) for y, z in ((-0.4, 1.9), (0, 2.05), (0.4, 1.9))]; c.done()
    N = os.path.join(Q, "nature_pack"); [asset(f"cactus_{k}", os.path.join(N, f + ".glb"), (2, 1), limit=520) for k, f in (("a", "Cactus_2"), ("b", "Cactus_3"), ("c", "Cactus_4"), ("d", "CactusFlowers_3"))]; [asset(f"rock_{k}", os.path.join(N, f + ".glb"), (2, 1), {"Rock": 0xc07c4e, "Grey": 0xc07c4e, "Stone": 0xc07c4e}) for k, f in (("a", "Rock_1"), ("b", "Rock_3"), ("c", "Rock_5"))]; asset("drybush", os.path.join(N, "Bush_1.glb"), (2, 1), {"Green": 0x9a8f4a}, limit=300)
    bands = [0xa8603a, 0xb86c42, 0xd89468, 0xc4784a, 0x9a5432, 0xe0a478, 0xb8683e, 0xcc8456]
    def strata(u, s, n): return mix(lin(0xc88a58), lin(0xb07a4c), 0.5 + n) if s > 0.75 else mix(lin(bands[int(max(0, min(0.999, u + n * 0.05)) * 14) % 8]), lin(0xb06a42), 0.25 + n * 0.5)
    prof = lambda u: 1.35 - 0.5 * min(1, u / 0.42) if u < 0.42 else 0.85 - 0.05 * ((u - 0.42) / 0.58) - (0.05 if u > 0.75 else 0)
    [hill(f"mesa_{i}", 1, 0.55, 18, 40, prof, strata, 0.26, 3 + i * 9.1, flat=1) for i in range(3)]

def ruins():
    SN = 0xf0f4fa; c = Model("bay"); CW = 3.4; RH = 3.6; W = WHITE; TR = 0xd8d4cc      # wall bay with a window hole 1.6 wide from 1.0 to 2.7; front at y -0.225
    def shell(c, hole=True):
        for s in (-1, 1): c.box(s * 1.25, 0, 0, 0.9, 0.45, RH, W, 0)
        if hole: c.box(0, 0, 0, 1.6, 0.45, 1.0, W, 0); c.box(0, 0, 2.7, 1.6, 0.45, 0.9, W, 0)
        else: c.box(0, 0, 0, 1.6, 0.45, RH, W, 0)
        c.box(0, -0.26, 3.3, CW, 0.16, 0.12, TR, 0.02); c.box(0, -0.3, 3.42, CW, 0.26, 0.1, TR, 0.02); c.box(0, -0.31, 3.52, CW, 0.27, 0.05, SN, 0.015); [c.box(s * 1.66, -0.25, 0, 0.1, 0.08, 3.3, TR, 0.015) for s in (-1, 1)]
    def bricks(c, x, z, n):      # plaster gone, brick showing
        for u, v in [(random.gauss(0, 0.32), random.gauss(0, 0.22)) for _ in range(n)]:
            if abs(x + u) < 1.4: c.box(x + round(u / 0.27) * 0.27 + (0.13 if round(v / 0.1) % 2 else 0), -0.232, z + round(v / 0.1) * 0.1, 0.25, 0.03, 0.085, random.choice([0x8a4a38, 0x9a5644, 0x7a4030]), 0)
    def surround(c, snow=True):
        [c.box(s * 0.89, -0.25, 0.95, 0.18, 0.12, 1.8, TR, 0.02) for s in (-1, 1)]; c.box(0, -0.27, 2.68, 2.1, 0.18, 0.2, TR, 0.03); c.prism([(-1.15, 2.88), (0, 3.2), (1.15, 2.88)], 0.18, 0.36, TR, 0.02, axis="y"); c.box(0, -0.3, 0.86, 2.15, 0.34, 0.14, TR, 0.03); c.box(0, -0.3, 1.0, 2.1, 0.32, 0.07, SN, 0.03)
    shell(c); surround(c); bricks(c, -1.2, 1.7, 26); c.done(); c = Model("bay_b"); shell(c); surround(c); bricks(c, 1.15, 0.8, 34); [c.box(s * 0.0 + x, 0.05, 1.0, 0.06, 0.06, 1.7, 0x5a4636, 0) for s in (0,) for x in (-0.76, 0.76)]; c.box(0, 0.05, 2.2, 1.55, 0.05, 0.06, 0x5a4636, 0, rot=(0, 0.25, 0)); c.done()
    c = Model("bay_boards"); shell(c); surround(c); bricks(c, -1.1, 2.6, 20); [c.box(0.02 * i, -0.2, 1.08 + i * 0.36, 1.85, 0.05, 0.24, random.choice([0x6b5238, 0x7a6044, 0x5a4430]), 0.01, rot=(0, random.uniform(-0.14, 0.14), 0)) for i in range(4)]; c.done()
    c = Model("bay_shut"); shell(c, False); bricks(c, 0.2, 2.2, 40); c.box(0, -0.23, 0, 2.0, 0.08, 2.6, 0x6a6660, 0.02); [c.box(0, -0.28, 0.05 + i * 0.2, 1.8, 0.05, 0.17, 0x7a5a48 if i % 4 else 0x6a4a3a, 0.01) for i in range(12)]; c.box(0, -0.4, 2.65, 2.3, 0.5, 0.08, TR, 0.02); c.box(0, -0.4, 2.73, 2.3, 0.5, 0.06, SN, 0.02); c.done()
    for k, h in (("a", 0.5), ("b", 1.3), ("c", 2.6)):      # broken wall tops, 1.7 wide, about h high
        c = Model("top_" + k); hs = [max(0.1, h * random.uniform(0.62, 1.12)) for _ in range(6)]
        for i, q in enumerate(hs): x = -0.85 + (i + 0.5) * 1.7 / 6; c.box(x, 0, 0, 1.7 / 6, 0.45, q, W, 0); c.box(x, 0, q, 1.7 / 6 + 0.02, 0.5, 0.09, SN, 0.02); [c.box(x + random.uniform(-0.05, 0.05), -0.232, max(0, q - 0.1 - j * 0.1), 0.23, 0.03, 0.085, random.choice([0x8a4a38, 0x9a5644]), 0) for j in range(random.randint(1, 4))]
        c.done()
    for k in range(2):
        c = Model(f"rubble_{k}")
        for i in range(34): d = abs(random.gauss(0, 0.75)); a = random.random() * math.tau; z = max(0, 0.75 - d * 0.5) * random.random(); s = random.uniform(0.18, 0.6); c.box(math.cos(a) * d * 1.5, math.sin(a) * d, z - 0.05, s, s * 0.7, s * 0.5, random.choice([0x8a7a70, 0x7f7a76, 0x9a5644, 0x9a8f84]), 0.02, rot=(random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), random.random() * 3))
        c.beam((-1, -0.3, 0.1), (0.9, 0.5, 1.3), 0.13, 0x5a4430); c.beam((0.4, -0.7, 0.05), (1.6, 0.2, 0.7), 0.1, 0x5a4430); c.done(snow=True)
    c = Model("tram"); RD, CM = 0x9a3a2c, 0xe0d4b4      # 13 m along x
    c.box(0, 0, 0.55, 12.8, 2.5, 0.35, 0x2a2d30, 0.05); c.box(0, 0, 0.85, 13, 2.6, 0.95, RD, 0.12, seg=2); c.box(0, 0, 1.78, 12.9, 2.56, 0.08, CM, 0.01); c.box(0, 0, 1.86, 12.6, 2.4, 0.95, 0x1c262e, 0.06); c.box(0, 0, 2.78, 13, 2.6, 0.35, CM, 0.1, seg=2); c.box(0, 0, 3.1, 12, 2.0, 0.16, 0x8a8f94, 0.06); c.box(0, 0, 3.24, 12.2, 2.2, 0.12, SN, 0.05)
    for s in (-1, 1): [c.box(-6.3 + i * 1.4, s * 1.235, 1.84, 0.16, 0.12, 1.0, CM, 0.02) for i in range(10)]; [c.box(x, s * 1.3, 0.75, 1.2, 0.06, 2.0, 0x7a2c20, 0.02) for x in (-4.2, 4.2)]; [c.box(x, s * 1.33, 1.6, 0.9, 0.04, 1.0, 0x1c262e, 0.01) for x in (-4.2, 4.2)]; [c.cyl((x, s * 0.75, 0.34), (x, s * 0.9, 0.34), 0.36, 0.36, 0x2a2725, 16) for x in (-4, -2.9, 2.9, 4)]
    [c.cyl((s * 6.48, 0.0, 1.3), (s * 6.56, 0, 1.3), 0.18, 0.16, 0xd8d8c8, 14) for s in (-1, 1)]; c.beam((-1, 0, 3.3), (0.6, 0, 4.4), 0.06, 0x2a2d30); c.beam((0.6, 0, 4.4), (-0.6, 0, 5.2), 0.06, 0x2a2d30); c.beam((-0.6, -0.8, 5.2), (-0.6, 0.8, 5.2), 0.07, 0x2a2d30); c.done()
    car("car_snow", True)
    c = Model("church"); ST, SD = 0x9a958f, 0x7f7a74; c.box(0, 0, 0, 12, 14, 13, ST, 0.08); c.prism([(-7.6, 13), (0, 19), (7.6, 13)], -7.4, 7.4, SN, 0.05, axis="y"); c.prism([(-6, 12.9), (0, 18.4), (6, 12.9)], -7.02, 7.02, ST, 0, axis="y")
    [c.box(s * 6.2, -6.6 + i * 3.3, 0, 0.9, 0.8, 9.5, SD, 0.1) for s in (-1, 1) for i in range(5)]; c.box(0, -7.2, 0, 5.2, 5.2, 24, ST, 0.08); [c.box(0, -7.2, z, 5.6, 5.6, 0.4, SD, 0.06) for z in (8, 15.6, 23.8)]; [c.box(s * 2.5, -9.75, 0, 0.8, 0.7, 23, SD, 0.08) for s in (-1, 1)]
    for z, w, h in ((1, 2.4, 4.6), (10, 1.3, 3.8), (17.2, 1.5, 4.6)): pts = [(-w / 2, z), (-w / 2, z + h * 0.6), (-w * 0.3, z + h * 0.85), (0, z + h), (w * 0.3, z + h * 0.85), (w / 2, z + h * 0.6), (w / 2, z)]; bm = bmesh.new(); bm.faces.new([bm.verts.new((p[0], -9.83, p[1])) for p in pts]); c.add(bm, 0x23262a); [c.beam((a[0], -9.86, a[1]), (b[0], -9.86, b[1]), 0.22, 0xb0aaa2) for a, b in zip(pts, pts[1:])]
    c.lathe([(3.4, 24.2), (2.5, 27.5), (1.5, 31)], 0x4a5560, (0.1, -7.2, 0), 8); [c.beam((0.1 + math.cos(a) * 1.5, -7.2 + math.sin(a) * 1.5, 30.9), (0.6 + math.cos(a) * 0.7, -7.2 + math.sin(a) * 0.7, 30.9 + h), 0.16, 0x4a3a30) for a, h in ((0.3, 3.6), (1.5, 2.2), (2.8, 4.4), (4.2, 1.6), (5.3, 3.0))]; [c.box(s * 2.4, -7.2 + t * 2.4, 24.2, 0.6, 0.6, 2.2, SD, 0.1) for s in (-1, 1) for t in (-1, 1)]; c.done()
    c = Model("fountain"); c.lathe([(3.5, 0), (3.5, 0.2), (3.2, 0.25), (3.2, 0.62), (3.4, 0.68), (3.4, 0.82), (2.95, 0.82), (2.9, 0.55)], 0xb0b0ae, seg=28); c.lathe([(0, 0.66), (2.95, 0.66)][::-1], SN, seg=28); c.lathe([(0.7, 0.6), (0.5, 0.9), (0.35, 1.7), (1.3, 2.0), (1.4, 2.15), (0.3, 2.15), (0.25, 2.9), (0.4, 3.1), (0, 3.4)], 0xa8a8a6, seg=20); c.lathe([(0, 2.24), (0.9, 2.22), (1.36, 2.16)][::-1], SN, seg=20); c.done()
    N = os.path.join(Q, "nature_pack"); asset("dead_a", os.path.join(N, "CommonTree_Dead_Snow_1.glb"), (2, 5.6), limit=1500); asset("dead_b", os.path.join(N, "CommonTree_Dead_Snow_3.glb"), (2, 5.2), limit=1000); asset("fir", os.path.join(N, "PineTree_Snow_2.glb"), (2, 6), limit=1100); asset("lamp_snow", os.path.join(Q, "street_pack", "Streetlight_Single.glb"), (2, 5.4), snow=True, limit=800); asset("bush_snow", os.path.join(N, "Bush_Snow_1.glb"), (2, 0.9), limit=350)

for f in (common, harbour, town, home, abbey, rail, ruins):
    if want(f.__name__): f(); out(f.__name__)
