// ファイル入出力を伴う読み込み（spec / brand / song_manifest）。
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Brand, SceneSpec } from "./schema";
import { parseLrc } from "../tools/align";
import { type CompileContext, type NBox, type SongResolution, SpecError } from "./plan";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const readJson = (p: string) => {
  if (!existsSync(p)) throw new SpecError(`ファイルがありません: ${p}`);
  return JSON.parse(readFileSync(p, "utf8").replace(/^﻿/, ""));
};

export const resolvePath = (base: string, p: string) => (isAbsolute(p) ? p : resolve(base, p));

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, value: unknown, label: string): T {
  const r = schema.safeParse(value);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.map(String).join(".") || "(root)"}: ${i.message}`);
    throw new SpecError(`${label} の形が不正です\n${lines.join("\n")}`);
  }
  return r.data;
}

export function loadBrand(ref: string, specDir: string) {
  const path = ref.endsWith(".json") ? resolvePath(specDir, ref) : join(ROOT, "brands", ref, "brand.json");
  const brand = parse(Brand, readJson(path), `brand (${path})`);
  return { brand, brandDir: dirname(path) };
}

type ManifestTrack = {
  file?: string;
  sha256?: string;
  bpm?: number;
  distribution_export?: { file?: string; sha256?: string };
  [k: string]: unknown;
};

export function resolveSong(song: NonNullable<SceneSpec["song"]>, specDir: string): SongResolution & { sha256?: string } {
  const manifestPath = resolvePath(specDir, song.manifest);
  const manifest = readJson(manifestPath) as Record<string, unknown>;
  const track = manifest[song.track] as ManifestTrack | undefined;
  if (!track || typeof track !== "object") throw new SpecError(`song_manifest に track "${song.track}" がありません`);
  const dist = song.prefer === "distribution_export" ? track.distribution_export : undefined;
  const file = dist?.file ?? track.file;
  const sha256 = dist?.file ? dist.sha256 : track.sha256;
  if (!file) throw new SpecError(`track "${song.track}" に音源ファイルの記載がありません`);
  // manifest 上の表記（NFC）と実ファイル名（macOS 由来の NFD など）が違うことがある
  const onDisk = [file, file.normalize("NFD"), file.normalize("NFC")].find((p) => existsSync(p)) ?? file;
  let startSec = 0;
  let durationSec: number | undefined;
  if (song.segment) {
    const seg = track[song.segment] as { start_sec?: number; duration_sec?: number } | undefined;
    if (!seg || typeof seg.start_sec !== "number") throw new SpecError(`track "${song.track}" に区間 "${song.segment}" がありません`);
    startSec = seg.start_sec;
    durationSec = seg.duration_sec;
  }
  return { audio: onDisk, bpm: track.bpm, startSec, durationSec, sha256: sha256?.toLowerCase() };
}

const probeCache = new Map<string, { duration: number | null; size: [number, number] | null }>();
function probe(abs: string) {
  const hit = probeCache.get(abs);
  if (hit) return hit;
  let res: { duration: number | null; size: [number, number] | null } = { duration: null, size: null };
  if (existsSync(abs)) {
    const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=width,height", "-of", "json", abs], { encoding: "utf8" });
    if (r.status !== 0) throw new SpecError(`ffprobe で読めません: ${abs}\n${r.stderr}`);
    const j = JSON.parse(r.stdout) as { format?: { duration?: string }; streams?: { width?: number; height?: number }[] };
    const v = j.streams?.find((x) => x.width);
    const d = Number(j.format?.duration);
    res = { duration: Number.isFinite(d) ? d : null, size: v?.width && v.height ? [v.width, v.height] : null };
  }
  probeCache.set(abs, res);
  return res;
}

export const mediaDuration = (abs: string) => probe(abs).duration;
export const imageSize = (abs: string): [number, number] => {
  const s = probe(abs).size;
  if (!s) throw new SpecError(`画像がありません（または寸法が読めません）: ${abs}`);
  return s;
};
/** foo.png の注目領域は foo.regions.json（`ms capture` が書く） */
export const regions = (absPng: string): Record<string, NBox> => {
  const p = absPng.replace(/\.[^.\/]+$/, ".regions.json");
  return existsSync(p) ? (readJson(p) as Record<string, NBox>) : {};
};

export function loadSpec(specPath: string) {
  const abs = resolve(specPath);
  const specDir = dirname(abs);
  const spec = parse(SceneSpec, readJson(abs), `spec (${abs})`);
  const { brand, brandDir } = loadBrand(spec.brand, specDir);
  const song = spec.song ? resolveSong(spec.song, specDir) : undefined;
  const ctx: CompileContext = { brand, brandDir, specDir, resolvePath, song, mediaDuration, imageSize, regions, lrc: (p) => parseLrc(readFileSync(p, "utf8")) };
  return { spec, ctx, specPath: abs };
}

export function sha256File(path: string): Promise<string> {
  return new Promise((res, rej) => {
    const h = createHash("sha256");
    createReadStream(path)
      .on("data", (d) => h.update(d))
      .on("end", () => res(h.digest("hex")))
      .on("error", rej);
  });
}
