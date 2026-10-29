// Blender 事前レンダー工程。Remotion の外で走らせ、連番 PNG をハッシュキーでキャッシュする。
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { PlateJob } from "../spec/plan";
import { ROOT } from "../spec/load";
import { hashFile, MS_DIR } from "./assets";

export function findBlender(): string | null {
  if (process.env.BLENDER_PATH && existsSync(process.env.BLENDER_PATH)) return process.env.BLENDER_PATH;
  const which = spawnSync(process.platform === "win32" ? "where" : "which", ["blender"], { encoding: "utf8" });
  if (which.status === 0) return which.stdout.split(/\r?\n/)[0].trim();
  // インストール版 → ポータブル版（~/tools/blender-*）の順。新しい版を優先
  for (const base of ["C:/Program Files/Blender Foundation", join(homedir(), "tools")]) {
    if (!existsSync(base)) continue;
    for (const d of readdirSync(base).filter((d) => /blender/i.test(d) || base.includes("Foundation")).sort().reverse()) {
      const exe = join(base, d, "blender.exe");
      if (existsSync(exe)) return exe;
    }
  }
  return null;
}

function blenderVersion(exe: string) {
  const r = spawnSync(exe, ["--version"], { encoding: "utf8" });
  return (r.stdout.split(/\r?\n/)[0] ?? "unknown").trim();
}

/** 連番ディレクトリの絶対パスを返す。キャッシュがあれば Blender を起動しない。 */
export async function renderPlate(job: PlateJob, log: (s: string) => void): Promise<string> {
  const exe = findBlender();
  if (!exe) {
    throw new Error(
      "Blender が見つかりません。インストール後、PATH に通すか環境変数 BLENDER_PATH に blender.exe を指定してください",
    );
  }
  const version = blenderVersion(exe);
  const key = createHash("sha256")
    .update(
      JSON.stringify({
        blend: await hashFile(job.blend),
        script: job.script ? await hashFile(job.script) : null,
        runner: await hashFile(join(ROOT, "blender", "ms_plate.py")),
        params: job.params,
        w: job.width,
        h: job.height,
        fps: job.fps,
        n: job.frameCount,
        t: job.transparent,
        version,
      }),
    )
    .digest("hex")
    .slice(0, 16);
  const dir = join(MS_DIR, "cache", "plates", key);
  if (existsSync(dir) && readdirSync(dir).filter((f) => f.endsWith(".png")).length === job.frameCount) {
    log(`  plate ${job.asset}: キャッシュ使用 (${key})`);
    return dir;
  }
  const tmp = `${dir}.tmp`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const jobFile = join(tmp, "job.json");
  writeFileSync(jobFile, JSON.stringify({ ...job, outDir: tmp }));
  log(`  plate ${job.asset}: Blender でレンダー中 (${job.frameCount}f, ${version})`);
  const r = spawnSync(
    exe,
    ["-b", job.blend, "--python-exit-code", "1", "--python", join(ROOT, "blender", "ms_plate.py"), "--", jobFile],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status !== 0) throw new Error(`Blender が失敗しました (exit ${r.status})\n${(r.stderr || r.stdout).slice(-2000)}`);
  rmSync(jobFile);
  const n = readdirSync(tmp).filter((f) => f.endsWith(".png")).length;
  if (n !== job.frameCount) throw new Error(`Blender の出力が ${n} 枚でした（期待 ${job.frameCount} 枚）`);
  renameSync(tmp, dir);
  return dir;
}
