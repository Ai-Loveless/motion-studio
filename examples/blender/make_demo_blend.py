"""検証用の demo.blend を作る（手作業なしで再生成できるように）。

    blender -b --factory-startup --python make_demo_blend.py -- demo.blend

回転するリング＋球。ms_color（"#rrggbb"）と ms_spin（回転数）をシーンのカスタムプロパティから読む
ドライバー代わりに、ms_plate の script（demo_setup.py）で反映する。
"""
import math
import sys

import bpy

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT"

bpy.ops.mesh.primitive_torus_add(major_radius=1.2, minor_radius=0.12, major_segments=128, minor_segments=24)
ring = bpy.context.object
ring.name = "Ring"
bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.55, segments=48, ring_count=24)
sphere = bpy.context.object
sphere.name = "Sphere"
bpy.ops.object.shade_smooth()

mat = bpy.data.materials.new("Accent")
mat.use_nodes = True
ring.data.materials.append(mat)
white = bpy.data.materials.new("White")
white.use_nodes = True
white.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.95, 0.95, 0.95, 1)
sphere.data.materials.append(white)

bpy.ops.object.camera_add(location=(0, -5.5, 1.6), rotation=(math.radians(74), 0, 0))
scene.camera = bpy.context.object
bpy.ops.object.light_add(type="AREA", location=(2, -3, 4))
bpy.context.object.data.energy = 600
bpy.context.object.data.size = 3
bpy.ops.object.light_add(type="POINT", location=(-3, -1, 1))
bpy.context.object.data.energy = 150

world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.3

bpy.ops.wm.save_as_mainfile(filepath=out)
