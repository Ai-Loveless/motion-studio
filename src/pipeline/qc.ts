// 書き出し後の機械検証。判断が要る「見た目の良し悪し」は stills を Agent／人が見る。
import { spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, readSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { RenderPlan } from "../spec/plan";

type Check = { name: string; level: "error" | "warn"; ok: boolean; detail: string };
export type QcReport = { file: string; pass: boolean; checks: Check[]; loudness?: { lufs: number; truePeak: number }; stills: string[] };

const run = (cmd: string, args: string[]) => spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** moov が mdat より前にあるか（faststart）。 */
function isFaststart(file: string): boolean {
  const fd = openSync(file, "r");
  try {
    let pos = 0;
    const head = Buffer.alloc(8);
    for (let i = 0; i < 50; i++) {
      if (readSync(fd, head, 0, 8, pos) < 8) return false;
      let size = head.readUInt32BE(0);
      const type = head.toString("latin1", 4, 8);
      if (type === "moov") return true;
      if (type === "mdat") return false;
      if (size === 1) {
        const big = Buffer.alloc(8);
        readSync(fd, big, 0, 8, pos + 8);
        size = Number(big.readBigUInt64BE(0));
      }
      if (size < 8) return false;
      pos += size;
    }
    return false;
  } finally {
    closeSync(fd);
  }
}

export function qc(file: string, plan: RenderPlan, opts: { stillsDir?: string } = {}): QcReport {
  const checks: Check[] = [];
  const add = (name: string, level: Check["level"], ok: boolean, detail: string) => checks.push({ name, level, ok, detail });

  const probe = run("ffprobe", ["-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", file]);
  if (probe.status !== 0) {
    add("ffprobe", "error", false, probe.stderr);
    return { file, pass: false, checks, stills: [] };
  }
  const info = JSON.parse(probe.stdout) as { streams: Record<string, string | number>[]; format: Record<string, string> };
  const v = info.streams.find((s) => s.codec_type === "video");
  const a = info.streams.find((s) => s.codec_type === "audio");
  if (!v) {
    add("video-stream", "error", false, "映像ストリームがありません");
    return { file, pass: false, checks, stills: [] };
  }
  const { width, height } = plan.output;
  add("resolution", "error", v.width === width && v.height === height, `${v.width}x${v.height}（期待 ${width}x${height}）`);
  const [num, den] = String(v.r_frame_rate).split("/").map(Number);
  add("fps", "error", Math.abs(num / den - plan.fps) < 0.01, `${num / den}（期待 ${plan.fps}）`);
  add("frames", "error", Number(v.nb_read_packets) === plan.durationInFrames, `${v.nb_read_packets}f（期待 ${plan.durationInFrames}f）`);
  if (plan.output.codec === "h264") {
    add("pix_fmt", "error", v.pix_fmt === "yuv420p", String(v.pix_fmt));
    add("color", "warn", v.color_primaries === "bt709" && v.color_transfer === "bt709" && v.color_space === "bt709", `${v.color_primaries}/${v.color_transfer}/${v.color_space}`);
    add("faststart", "warn", isFaststart(file), "moov atom が先頭（Web 即再生）");
  }
  add("audio-stream", "error", Boolean(a) === plan.qc.hasAudio, a ? `${a.codec_name} ${a.sample_rate}Hz` : "なし");

  let loudness: QcReport["loudness"];
  if (a) {
    const r = run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]);
    const summary = r.stderr.slice(r.stderr.lastIndexOf("Summary:"));
    const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]);
    const truePeak = Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1]);
    loudness = { lufs, truePeak };
    // 短尺の告知動画は曲本体より大きくなりがちなので警告止まり。配信用マスターの判断は人が行う。
    add("loudness", "warn", Math.abs(lufs - plan.qc.targetLufs) <= 2, `${lufs} LUFS（目標 ${plan.qc.targetLufs}±2）`);
    add("true-peak", "warn", truePeak <= plan.qc.maxTruePeak, `${truePeak} dBTP（上限 ${plan.qc.maxTruePeak}）`);
  }

  // 目視用の静止画（最初の入り・中央・最後の出の手前）
  const stills: string[] = [];
  if (opts.stillsDir) {
    mkdirSync(opts.stillsDir, { recursive: true });
    const n = plan.durationInFrames;
    for (const f of [Math.min(n - 1, Math.round(plan.fps * 0.5)), Math.floor(n / 2), Math.max(0, n - Math.round(plan.fps * 0.5))]) {
      const out = join(opts.stillsDir, `f${String(f).padStart(5, "0")}.png`);
      const r = run("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", `select=eq(n\\,${f})`, "-frames:v", "1", out]);
      if (r.status === 0) stills.push(out);
    }
  }

  const pass = checks.every((c) => c.ok || c.level === "warn");
  const report: QcReport = { file, pass, checks, loudness, stills };
  writeFileSync(join(dirname(file), `${file.split(/[\\/]/).pop()}.qc.json`), JSON.stringify(report, null, 2));
  return report;
}

export function formatQc(r: QcReport) {
  const lines = r.checks.map((c) => `  ${c.ok ? "OK  " : c.level === "error" ? "FAIL" : "WARN"} ${c.name.padEnd(13)} ${c.detail}`);
  return `${r.pass ? "QC PASS" : "QC FAIL"}  ${r.file}\n${lines.join("\n")}`;
}
