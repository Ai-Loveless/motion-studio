# ms_plate.py から実行される。params（spec の plate.params）と job（解像度・尺）が渡る。
import math

scene = bpy.context.scene
ring = bpy.data.objects["Ring"]
hexcol = str(params.get("color", "#f08a6b")).lstrip("#")
rgb = [int(hexcol[i : i + 2], 16) / 255 for i in (0, 2, 4)]
# sRGB → linear（Blender の色入力は linear）
lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
bsdf = ring.data.materials[0].node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (*lin, 1)
bsdf.inputs["Metallic"].default_value = 0.6
bsdf.inputs["Roughness"].default_value = 0.3

# 尺全体で spin 回転（尺が変わっても動きの割合は同じ）
n = job["frameCount"]
spin = float(params.get("spin", 1))
ring.rotation_mode = "XYZ"
ring.rotation_euler = (math.radians(70), 0, 0)
ring.keyframe_insert("rotation_euler", frame=1)
ring.rotation_euler = (math.radians(70), 0, math.radians(360 * spin))
ring.keyframe_insert("rotation_euler", frame=n + 1)
for fc in ring.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        kp.interpolation = "LINEAR"

# 検証を速くするため EEVEE のサンプル数を抑える
scene.eevee.taa_render_samples = 16

# 横長では縦の画角、縦長では横の画角を固定し、どの比率でも被写体が切れないようにする
cam = scene.camera.data
cam.sensor_fit = "VERTICAL" if job["width"] >= job["height"] else "HORIZONTAL"
cam.lens = 42
