// ロケーション作成工程（写真1枚 → Blender ブロックアウト）。解析と組み立ては blender/ms_location.py が Blender 内で行う。
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { LocationSpec } from "../spec/schema";
import { ROOT, resolvePath } from "../spec/load";
import { SpecError } from "../spec/plan";
import { findBlender } from "./blender";

export function loadLocation(specPath: string) {
  const abs = resolve(specPath);
  const parsed = LocationSpec.safeParse(JSON.parse(readFileSync(abs, "utf8")));
  if (!parsed.success) throw new SpecError(`${abs}\n${parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  const spec = parsed.data;
  const image = resolvePath(dirname(abs), spec.image);
  if (!existsSync(image)) throw new SpecError(`画像がありません: ${image}`);
  return { spec, image, dir: dirname(abs) };
}

/** location.blend / location.json / location.glb / overlay.png を書き、出力ディレクトリを返す。 */
export function buildLocation(specPath: string, opts: { outDir?: string } = {}, log: (s: string) => void = console.log): string {
  const { spec, image, dir } = loadLocation(specPath);
  const exe = findBlender();
  if (!exe) throw new SpecError("Blender が見つかりません。PATH に通すか環境変数 BLENDER_PATH を指定してください（ms doctor）");
  const outDir = resolve(opts.outDir ?? join(dir, "out", spec.id));
  mkdirSync(outDir, { recursive: true });
  const jobFile = join(outDir, ".location-job.json");
  writeFileSync(jobFile, JSON.stringify({ spec, image, outDir }));
  log(`  ${basename(image)} → ${outDir}`);
  const r = spawnSync(
    exe,
    ["-b", "--factory-startup", "--python-exit-code", "1", "--python", join(ROOT, "blender", "ms_location.py"), "--", jobFile],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  rmSync(jobFile, { force: true });
  if (r.status !== 0) throw new Error(`Blender が失敗しました (exit ${r.status})\n${(r.stderr || r.stdout).slice(-2000)}`);
  const line = r.stdout.split(/\r?\n/).find((l) => l.startsWith("MS_LOCATION"));
  if (line) log(`  ${line.replace("MS_LOCATION ", "")}`);
  return outDir;
}
