"""motion-studio のロケーション作成（写真1枚 → 部屋のブロックアウト）。

    blender -b --factory-startup --python-exit-code 1 --python ms_location.py -- job.json

job.json（src/pipeline/location.ts が書く）:
  spec   : LocationSpec（zod で検証・既定値適用済み）
  image  : 元画像の絶対パス
  outDir : 出力先。location.blend / location.json / location.glb / overlay.png を書く

1. 構造線（既知の3D直線上の画素点）と奥行き方向の線分から、カメラ（高さ・向き）と部屋（左の壁・奥の壁）を推定する
2. 物体の画素を、method ごとに決めた面へ逆投影して箱にする
3. Blender に組み、照合用カメラ CAM_Match に元画像を背景として敷く
4. 元画像にワイヤーフレームを重ねた overlay.png を書く（カメラが合っているかの目視確認用）

解析座標: X=右, Y=上, Z=奥。Blender 座標: X=右, Y=奥, Z=上。単位 m。原点はカメラ真下の床。
主点は画像中心、レンズ歪みなしと仮定する。
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

job = json.load(open(sys.argv[sys.argv.index("--") + 1], encoding="utf-8"))
S, OUT = job["spec"], job["outDir"]
os.makedirs(OUT, exist_ok=True)

img = bpy.data.images.load(job["image"])
W, H = img.size
F = W * S["lens35mm"] / 36.0  # 35mm判換算の焦点距離 → 画素（横 36mm 基準）
CX, CY = W / 2, H / 2
A = S["assumptions"]
HR, TABLE_H = A["ceilingHeight"], A["tableHeight"]


# ---- カメラと部屋の推定 ------------------------------------------------------
def rot(yaw, pitch, roll):
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    Ry = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])  # yaw>0: 右を向く
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])  # pitch>0: 上を向く
    Rz = np.array([[cr, sr, 0], [-sr, cr, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


def project(P, cam):
    h, yaw, pitch, roll = cam
    pc = rot(yaw, pitch, roll) @ (np.asarray(P, float) - np.array([0, h, 0]))
    return np.array([CX + F * pc[0] / pc[2], CY - F * pc[1] / pc[2]])


def vp_depth(cam):
    d = rot(*cam[1:]) @ np.array([0, 0, 1.0])
    return np.array([CX + F * d[0] / d[2], CY - F * d[1] / d[2]])


SL = S["structureLines"]


def residuals(p):
    h, yaw, pitch, roll, xl, D = p
    cam = (h, yaw, pitch, roll)
    lines = {
        "leftWallCeiling": ([xl, HR, 1], [xl, HR, D]),
        "backWallCeiling": ([xl, HR, D], [xl + 5, HR, D]),
        "backWallFloor": ([xl, 0, D], [xl + 5, 0, D]),
        "backLeftCorner": ([xl, 0, D], [xl, HR, D]),
    }
    r = []
    vp = vp_depth(cam)
    for a, b in S["depthParallel"]:  # 線分の向きが奥行きの消失点を向くか（線分の長さで重み付け）
        a, b = np.array(a, float), np.array(b, float)
        d1, d2 = vp - (a + b) / 2, b - a
        r.append((d1[0] * d2[1] - d1[1] * d2[0]) / np.linalg.norm(d1))
    for k, (P0, P1) in lines.items():  # 点と、直線の投影との距離
        a, b = project(P0, cam), project(P1, cam)
        n = np.array([-(b - a)[1], (b - a)[0]]) / np.linalg.norm(b - a)
        r += [float(np.dot(np.array(q) - a, n)) for q in SL[k]]
    return np.array(r)


def solve(p0, iters=200):
    """Levenberg–Marquardt（数値微分）。scipy を使わずに Blender 内蔵の numpy だけで解く"""
    p, lam = np.array(p0, float), 1e-3
    r = residuals(p)
    for _ in range(iters):
        J = np.empty((len(r), len(p)))
        for i in range(len(p)):
            dp = np.zeros_like(p)
            dp[i] = 1e-6 * max(1.0, abs(p[i]))
            J[:, i] = (residuals(p + dp) - r) / dp[i]
        g, Hm = J.T @ r, J.T @ J
        step = np.linalg.solve(Hm + lam * np.diag(np.diag(Hm) + 1e-12), -g)
        r2 = residuals(p + step)
        if r2 @ r2 < r @ r:
            p, r, lam = p + step, r2, lam * 0.3
            if np.linalg.norm(step) < 1e-10 * (1 + np.linalg.norm(p)):
                break
        else:
            lam *= 10
    return p, r


(h, yaw, pitch, roll, xl, D), res = solve([1.4, 0.1, -0.05, 0.0, -2.5, 6.0])
cam = (h, yaw, pitch, roll)


def bp_plane(u, v, n, d0):
    dvec = rot(yaw, pitch, roll).T @ np.array([(u - CX) / F, -(v - CY) / F, 1.0])
    o = np.array([0, h, 0])
    return o + (d0 - np.dot(n, o)) / np.dot(n, dvec) * dvec


on_y = lambda u, v, y: bp_plane(u, v, np.array([0, 1, 0]), y)
on_back = lambda u, v: bp_plane(u, v, np.array([0, 0, 1]), D)
on_left = lambda u, v: bp_plane(u, v, np.array([1, 0, 0]), xl)

if S["rightWallFloor"]:
    XR = float(np.mean([on_y(u, v, 0)[0] for u, v in S["rightWallFloor"]])) + 0.05  # 巾木の厚み分
    right_conf = "low"
else:  # 右の壁が写っていない：奥の壁と天井の境界を画面の右端まで伸ばした位置で床・天井を打ち切る
    vy = SL["backWallCeiling"][-1][1] if SL["backWallCeiling"] else 0
    XR, right_conf = float(on_back(W - 1, vy)[0]), None


# ---- 物体 --------------------------------------------------------------------
def B(p):  # 解析座標 → Blender
    return [float(p[0]), float(p[2]), float(p[1])]


def box(o, x0, x1, y0, y1, z0, z1, note=None):
    return dict(name=o["name"], type=o["type"], center=[round(v, 3) for v in B([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2])],
                size=[round(abs(x1 - x0), 3), round(abs(z1 - z0), 3), round(abs(y1 - y0), 3)], confidence=o["confidence"], note=note or o.get("note", ""))


objs = []
for o in S["objects"]:
    m, px = o["method"], o["px"]
    if m == "table-top":
        P = np.array([on_y(u, v, TABLE_H) for u, v in px])
        x1 = P[:, 0].max()
        note = o.get("note") or f"天板の4隅を高さ {TABLE_H} m の面へ逆投影"
        if o.get("clipToRightWall") is not None:
            x1 = min(x1, XR - o["clipToRightWall"])
            note += "。右端は右の壁の手前で打ち切り（推定）"
        objs.append(box(o, P[:, 0].min(), x1, 0, TABLE_H, P[:, 2].min(), P[:, 2].max(), note))
    elif m == "table-back-edge":
        a, b = on_y(*px[0], TABLE_H), on_y(*px[1], TABLE_H)
        objs.append(box(o, a[0], b[0], 0, TABLE_H, min(a[2], b[2]) - o["depth"], max(a[2], b[2])))
    elif m == "back-wall-rect":
        P = [on_back(u, v) for u, v in px]
        objs.append(box(o, P[0][0], P[1][0], min(p[1] for p in P), max(p[1] for p in P), D - o["thickness"], D))
    elif m == "left-wall-top-edge":
        P = [on_left(u, v) for u, v in px]
        objs.append(box(o, xl - 0.02, xl + 0.02, 0, float(np.mean([p[1] for p in P])), P[0][2], P[1][2]))
    elif m == "back-wall-top-edge":
        P = [on_back(u, v) for u, v in px]
        objs.append(box(o, P[0][0] + o["trimLeft"], P[1][0], 0, float(np.mean([p[1] for p in P])), D - o["offset"][1], D - o["offset"][0]))
    elif m == "ceiling-rect":
        p0, p1 = on_y(*px[0], HR), on_y(*px[1], HR)
        objs.append(box(o, p0[0], p1[0], HR - 0.03, HR, min(p0[2], p1[2]), max(p0[2], p1[2])))
    elif m == "ceiling-edge-to-right-back":
        P = [on_y(u, v, HR) for u, v in px]
        objs.append(box(o, P[0][0] - 0.02, XR, 0, HR, P[0][2], D))
    elif m == "floor-against-right-wall":
        P = [on_y(u, v, 0) for u, v in px]
        objs.append(box(o, XR - o["thickness"], XR, o["height"][0], o["height"][1], min(p[2] for p in P) - o["extend"], max(p[2] for p in P)))

planes = [
    dict(name="Floor", plane="Z=0", x=[xl, XR], y=[-1.0, D], confidence="high"),
    dict(name="Ceiling", plane=f"Z={HR}", x=[xl, XR], y=[-1.0, D], confidence="medium", note=A["notes"].get("ceilingHeight", "天井高は仮定")),
    dict(name="Wall_back", plane=f"Y={D:.3f}", x=[xl, XR], confidence="high"),
    dict(name="Wall_left", plane=f"X={xl:.3f}", y=[-1.0, D], confidence="high"),
]
if right_conf:
    planes.append(dict(name="Wall_right", plane=f"X={XR:.3f}", y=[-1.0, D], confidence=right_conf, note="床との境界の点のみから推定"))
for p in planes:
    for k in ("x", "y"):
        if k in p:
            p[k] = [round(float(v), 3) for v in p[k]]

# ---- Blender に組む ----------------------------------------------------------
sc = bpy.context.scene
for o in list(sc.objects):
    bpy.data.objects.remove(o, do_unlink=True)
sc.unit_settings.system = "METRIC"


def coll(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


C = {k: coll(k) for k in ["Room", "Furniture", "Fixtures", "Camera"]}
COLORS = {"room": (0.82, 0.82, 0.80, 1), "table": (0.85, 0.80, 0.65, 1), "board": (0.95, 0.95, 0.97, 1), "door": (0.80, 0.68, 0.45, 1),
          "light": (1.0, 1.0, 0.9, 1), "column": (0.78, 0.78, 0.76, 1), "radiator": (0.9, 0.9, 0.9, 1)}


def mat(key):
    m = bpy.data.materials.get(key) or bpy.data.materials.new(key)
    m.diffuse_color = COLORS.get(key, (0.7, 0.7, 0.7, 1))
    return m


def link(o, c, key, conf):
    c.objects.link(o)
    o.data.materials.append(mat(key))
    o["confidence"] = conf


x0, x1, y1 = xl, XR, D
quads = {"Floor": [(x0, -1, 0), (x1, -1, 0), (x1, y1, 0), (x0, y1, 0)], "Ceiling": [(x0, -1, HR), (x0, y1, HR), (x1, y1, HR), (x1, -1, HR)],
         "Wall_back": [(x0, y1, 0), (x1, y1, 0), (x1, y1, HR), (x0, y1, HR)], "Wall_left": [(x0, -1, 0), (x0, y1, 0), (x0, y1, HR), (x0, -1, HR)],
         "Wall_right": [(x1, y1, 0), (x1, -1, 0), (x1, -1, HR), (x1, y1, HR)]}
for p in planes:
    me = bpy.data.meshes.new(p["name"])
    me.from_pydata(quads[p["name"]], [], [(0, 1, 2, 3)])
    link(bpy.data.objects.new(p["name"], me), C["Room"], "room", p["confidence"])
for o in objs:
    me = bpy.data.meshes.new(o["name"])
    sx, sy, sz = (s / 2 for s in o["size"])
    v = [(x * sx, y * sy, z * sz) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    ob = bpy.data.objects.new(o["name"], me)
    ob.location = o["center"]
    link(ob, C["Furniture"] if o["type"] == "table" else C["Fixtures"], o["type"], o["confidence"])

# 照合用カメラ：推定値をそのまま入れ、元画像を背景に敷く
Rw = rot(yaw, pitch, roll).T  # カメラ→世界（解析座標）
conv = lambda v: Vector((v[0], v[2], v[1]))
cam_m = Matrix((conv(Rw[:, 0]), conv(Rw[:, 1]), -conv(Rw[:, 2]))).transposed()  # 列: 右, 上, 後ろ
cd = bpy.data.cameras.new("CAM_Match")
cd.lens, cd.sensor_fit, cd.sensor_width, cd.clip_start, cd.clip_end = S["lens35mm"], "HORIZONTAL", 36.0, 0.05, 100
cobj = bpy.data.objects.new("CAM_Match", cd)
C["Camera"].objects.link(cobj)
cobj.matrix_world = Matrix.Translation((0, 0, h)) @ cam_m.to_4x4()
cd.show_background_images = True
bg = cd.background_images.new()
bg.image, bg.alpha, bg.frame_method = img, 0.6, "FIT"
sc.camera = cobj
r = sc.render
r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
# plate として使うときの描画（プレイブラスト相当）
r.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading
sh.light, sh.color_type, sh.show_shadows, sh.show_cavity, sh.show_object_outline = "STUDIO", "MATERIAL", True, True, True

# ---- 出力 --------------------------------------------------------------------
blend_path = os.path.join(OUT, "location.blend")
img.filepath = bpy.path.relpath(job["image"], start=OUT) if os.path.splitdrive(job["image"])[0] == os.path.splitdrive(OUT)[0] else job["image"]
bpy.ops.wm.save_as_mainfile(filepath=blend_path, relative_remap=False)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "location.glb"), export_format="GLB", export_cameras=True)


def edges_px():
    """各メッシュの辺を CAM_Match で画素へ投影（カメラ背後は切り落とす）"""
    out = []
    for o in sc.objects:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        for e in o.data.edges:
            a, b = mw @ o.data.vertices[e.vertices[0]].co, mw @ o.data.vertices[e.vertices[1]].co
            pts = []
            for i in range(41):
                p = world_to_camera_view(sc, cobj, a.lerp(b, i / 40))
                pts.append((p.x * W, (1 - p.y) * H) if p.z > 0.05 else None)
            out.append((o.users_collection[0].name, pts))
    return out


def write_overlay(path):
    px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1].copy()  # 上下を画像の向きに
    px[..., :3] *= 0.75
    col = {"Room": (0, 0.9, 1), "Furniture": (1, 0.86, 0), "Fixtures": (1, 0.24, 0.86)}

    def seg(p, q, c, rad=1.5):
        n = int(max(abs(q[0] - p[0]), abs(q[1] - p[1]))) + 1
        t = np.linspace(0, 1, n)[:, None]
        xy = np.array(p) * (1 - t) + np.array(q) * t
        for dx in np.arange(-rad, rad + 0.1, 1.0):
            for dy in np.arange(-rad, rad + 0.1, 1.0):
                xs, ys = np.round(xy[:, 0] + dx).astype(int), np.round(xy[:, 1] + dy).astype(int)
                ok = (xs >= 0) & (xs < W) & (ys >= 0) & (ys < H)
                px[ys[ok], xs[ok], :3] = c

    for name, pts in edges_px():
        for p, q in zip(pts, pts[1:]):
            if p and q:
                seg(p, q, col[name])
    hz = [project([-1000, h, 300], cam), project([1000, h, 300], cam)]
    seg(hz[0], hz[1], (0.3, 1, 0.3), 1.0)  # 地平線
    o = bpy.data.images.new("overlay", W, H, alpha=True)
    o.pixels[:] = px[::-1].ravel()
    o.filepath_raw, o.file_format = path, "PNG"
    o.save()
    return hz


hz = write_overlay(os.path.join(OUT, "overlay.png"))
vp = vp_depth(cam)
rms = float(np.sqrt((res**2).mean()))
loc = dict(
    version=1,
    id=S["id"],
    image=dict(path=job["image"], size_px=[W, H]),
    source=S["source"],
    coordinateSystem="Blender Z-up, m。原点=カメラ真下の床。+Y=奥の壁の方向, +X=右",
    camera=dict(
        name="CAM_Match", position=[0.0, 0.0, round(float(h), 3)], matrixWorld3x3=[[round(float(v), 6) for v in row] for row in cam_m],
        yawDeg=round(-math.degrees(yaw), 2), pitchDeg=round(math.degrees(pitch), 2), rollDeg=round(math.degrees(roll), 2),
        lens35mm=S["lens35mm"], fPx=F, fovHDeg=round(math.degrees(2 * math.atan(W / 2 / F)), 2), fovVDeg=round(math.degrees(2 * math.atan(H / 2 / F)), 2),
        depthVanishingPointPx=[round(float(v), 1) for v in vp], horizonPx=[[round(float(v), 1) for v in p] for p in hz],
        fit=dict(rmsPx=round(rms, 2), maxPx=round(float(abs(res).max()), 2), n=len(res)),
    ),
    room=dict(leftWallX=round(float(xl), 3), rightWallX=round(float(XR), 3), backWallY=round(float(D), 3), ceilingHeight=HR),
    planes=planes,
    objects=objs,
    notReconstructed=S["notReconstructed"],
    assumptions=["主点=画像中心", "レンズ歪みなし", f"天井高 {HR} m", f"机の高さ {TABLE_H} m", "depthParallel の線分は奥の壁に垂直", "壁は床に垂直"],
    notes=A["notes"],
)
json.dump(loc, open(os.path.join(OUT, "location.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"MS_LOCATION fit rms {rms:.2f}px  camera h {h:.3f}m yaw {-math.degrees(yaw):.2f} pitch {math.degrees(pitch):.2f} roll {math.degrees(roll):.2f}  room {xl:.2f}..{XR:.2f} x {D:.2f}m  objects {len(objs)}")
