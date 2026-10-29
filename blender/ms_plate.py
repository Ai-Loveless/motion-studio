"""motion-studio の Blender 事前レンダー。

    blender -b scene.blend --python-exit-code 1 --python ms_plate.py -- job.json

job.json（src/pipeline/blender.ts が書く）に従って解像度・fps・尺・透過を設定し、
outDir に 0001.png からの連番を書き出す。params はシーンのカスタムプロパティ ms_<name> と、
script（任意）の実行時グローバル変数 `params` として渡る。
"""
import json
import os
import sys

import bpy

job_path = sys.argv[sys.argv.index("--") + 1]
with open(job_path, encoding="utf-8") as f:
    job = json.load(f)

scene = bpy.context.scene
r = scene.render
r.resolution_x = job["width"]
r.resolution_y = job["height"]
r.resolution_percentage = 100
r.fps = job["fps"]
r.fps_base = 1.0
scene.frame_start = 1
scene.frame_end = job["frameCount"]
r.film_transparent = bool(job["transparent"])
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGBA" if job["transparent"] else "RGB"
r.image_settings.color_depth = "8"
r.filepath = os.path.join(job["outDir"], "####")
r.use_file_extension = True

params = job.get("params", {})
for k, v in params.items():
    scene[f"ms_{k}"] = v

if job.get("script"):
    with open(job["script"], encoding="utf-8") as f:
        code = f.read()
    exec(compile(code, job["script"], "exec"), {"bpy": bpy, "params": params, "job": job, "__name__": "__ms_plate__"})

bpy.ops.render.render(animation=True)
