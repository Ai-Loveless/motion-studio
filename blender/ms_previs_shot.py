"""プレビズの撮影スクリプト。plate レイヤーの script に指定し、`ms location` で作った location.blend に対して実行する。

ms_plate.py から渡るもの: bpy, params（plate の params）, job（fps / frameCount / outDir など）。
1ショット1ムーブ：照合用カメラ CAM_Match を複製し、向きは固定のまま水平な前方へ一定速度で進める（負の値で後退）。

params:
  personX, personY   人物代役の立ち位置（Blender 座標 m）。省略すると人物を置かない
  personHeight       身長 m（既定 1.65）
  dolly              移動距離 m（既定 0）
  holdIn, move       動き出すまでの秒数、動いている秒数（残りは静止）
書き出し: job.outDir に camera.json（全フレームのカメラと、人物の画面内サイズの開始→終了）
"""
import json
import math
import os

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sc = bpy.context.scene
base = bpy.data.objects["CAM_Match"]
fps, n = job["fps"], job["frameCount"]

# ---- 人物代役（簡易人形） ----
parts = []
if "personX" in params and "personY" in params:
    k = float(params.get("personHeight", 1.65)) / 1.65
    pos = Vector((float(params["personX"]), float(params["personY"]), 0.0))
    col = bpy.data.collections.new("StandIn")
    sc.collection.children.link(col)
    mat = bpy.data.materials.new("person")
    mat.diffuse_color = (0.85, 0.25, 0.20, 1)
    root = bpy.data.objects.new("StandIn_Root", None)
    col.objects.link(root)
    root.location = pos
    d = base.matrix_world.translation - pos
    root.rotation_euler = (0, 0, math.atan2(-d.x, d.y))  # 正面をカメラへ
    for name, kind, loc, dims in [("Head", "sphere", (0, 0, 1.54), 0.11), ("Torso", "cyl", (0, 0, 1.17), (0.17, 0.56)),
                                  ("LegL", "cyl", (-0.09, 0, 0.45), (0.07, 0.90)), ("LegR", "cyl", (0.09, 0, 0.45), (0.07, 0.90)),
                                  ("ArmL", "cyl", (-0.24, 0, 1.12), (0.045, 0.62)), ("ArmR", "cyl", (0.24, 0, 1.12), (0.045, 0.62))]:
        if kind == "sphere":
            bpy.ops.mesh.primitive_uv_sphere_add(radius=dims * k, segments=16, ring_count=8)
        else:
            bpy.ops.mesh.primitive_cylinder_add(radius=dims[0] * k, depth=dims[1] * k, vertices=12)
        o = bpy.context.object
        o.name = f"StandIn_{name}"
        for c in o.users_collection:
            c.objects.unlink(o)
        col.objects.link(o)
        o.data.materials.append(mat)
        o.parent, o.location = root, Vector(loc) * k
        parts.append(o)

# ---- カメラ移動 ----
cd = base.data.copy()
cd.show_background_images = False
cam = bpy.data.objects.new("CAM_Previs", cd)
sc.collection.objects.link(cam)
cam.matrix_world = base.matrix_world.copy()
fwd = -(base.matrix_world.to_3x3() @ Vector((0, 0, 1)))
fwd.z = 0
fwd.normalize()
p0 = base.matrix_world.translation.copy()
p1 = p0 + fwd * float(params.get("dolly", 0))
f0 = 1 + round(float(params.get("holdIn", 0)) * fps)
f1 = min(n, f0 + round(float(params.get("move", 0)) * fps))
for f, p in [(1, p0), (f0, p0), (f1, p1), (n, p1)]:
    cam.location = p
    cam.keyframe_insert("location", frame=f)
for fc in cam.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        kp.interpolation = "LINEAR"  # 等速（加速なし）
sc.camera = cam


def framing(frame):
    """人物の画面内の高さ（画面の高さに対する比）と位置"""
    if not parts:
        return None
    sc.frame_set(frame)
    vs = [world_to_camera_view(sc, cam, o.matrix_world @ v.co) for o in parts for v in o.data.vertices]
    ys, xs = [v.y for v in vs], [v.x for v in vs]
    return dict(heightFrac=round(max(ys) - min(ys), 3), top=round(1 - max(ys), 3), bottom=round(1 - min(ys), 3), centerX=round((max(xs) + min(xs)) / 2, 3))


out = dict(fps=fps, frames=n, lens35mm=cd.lens, resolution=[sc.render.resolution_x, sc.render.resolution_y],
           move=dict(type="dolly", distance=float(params.get("dolly", 0)), startFrame=f0, endFrame=f1, interpolation="linear"),
           framing=dict(start=framing(1), end=framing(n)), keys=[])
for f in range(1, n + 1):
    sc.frame_set(f)
    m = cam.matrix_world
    out["keys"].append(dict(frame=f, location=[round(v, 4) for v in m.translation], rotationQuat=[round(v, 6) for v in m.to_quaternion()]))
sc.frame_set(1)
json.dump(out, open(os.path.join(job["outDir"], "camera.json"), "w", encoding="utf-8"), indent=1)
print("MS_PREVIS framing", json.dumps(out["framing"]))
