// spec → (Blender) → Remotion → QC の実行。同じ入力なら再レンダーしない。
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { compile, type RenderPlan } from "../spec/plan";
import { loadSpec, ROOT } from "../spec/load";
import { hashFile, MS_DIR, stage } from "./assets";
import { renderPlate } from "./blender";
import { renderJizura } from "./jizura";
import { formatQc, qc } from "./qc";

type Log = (s: string) => void;

/** scene3d（WebGL）を含む plan だけ GPU 描画を有効にする。含まない plan の描画結果は変えない。 */
function chromiumFor(plan: RenderPlan) {
  const uses3d = [...plan.layers, ...plan.scenes.flatMap((s) => s.layers)].some((l) => l.type === "scene3d");
  return uses3d ? { chromiumOptions: { gl: "angle" as const } } : {};
}

/** 描画結果に影響するコード（Remotion 側と plan）のハッシュ。コードが変われば再レンダーされる。 */
function codeHash() {
  const h = createHash("sha256");
  const files = [
    ...readdirSync(join(ROOT, "src", "remotion")).map((f) => join(ROOT, "src", "remotion", f)),
    join(ROOT, "src", "spec", "plan.ts"),
    join(ROOT, "node_modules", "remotion", "package.json"),
  ];
  for (const f of files.sort()) if (statSync(f).isFile()) h.update(readFileSync(f));
  return h.digest("hex");
}

async function planKey(plan: RenderPlan) {
  const contentHashes: Record<string, string> = {};
  for (const [name, p] of Object.entries(plan.assets)) {
    contentHashes[name] = statSync(p).isDirectory() ? p : await hashFile(p); // plate はディレクトリ名自体がハッシュキー
  }
  return createHash("sha256")
    .update(JSON.stringify({ plan: { ...plan, assets: contentHashes }, code: codeHash() }))
    .digest("hex")
    .slice(0, 20);
}

/** 全 plan の素材を1つの public に並べ、1回だけバンドルする（Remotion はバンドルへ public をコピーする）。 */
async function prepare(plans: RenderPlan[], log: Log) {
  for (const plan of plans) for (const job of plan.plates) plan.assets[job.asset] = await renderPlate(job, log);
  for (const plan of plans) for (const job of plan.jizura) plan.assets[job.asset] = await renderJizura(job, log);
  const runDir = join(MS_DIR, "jobs", `run-${process.pid}-${Date.now()}`);
  const publicDir = join(runDir, "public");
  for (const plan of plans) stage(plan.assets, publicDir);
  log("  Remotion バンドル中…");
  const serveUrl = await bundle({ entryPoint: join(ROOT, "src", "remotion", "index.ts"), publicDir });
  return { serveUrl, cleanup: () => rmSync(runDir, { recursive: true, force: true }) };
}

export type RenderOptions = { outputs?: string[]; variants?: string[]; outDir?: string; force?: boolean; log?: Log };

export function planAll(specPath: string, opts: Pick<RenderOptions, "outputs" | "variants"> = {}) {
  const { spec, ctx } = loadSpec(specPath);
  const outputs = spec.outputs.map((o) => (typeof o === "string" ? o : o.id)).filter((id) => !opts.outputs || opts.outputs.includes(id));
  const variants = (spec.variants?.length ? spec.variants.map((v) => v.id) : [null]).filter(
    (id) => !opts.variants || (id !== null && opts.variants.includes(id)),
  );
  if (!outputs.length) throw new Error(`指定の output は spec にありません（${spec.outputs.map((o) => (typeof o === "string" ? o : o.id)).join(", ")}）`);
  if (!variants.length) throw new Error("指定の variant は spec にありません");
  const plans = variants.flatMap((v) => outputs.map((o) => compile(spec, ctx, o, v)));
  return { spec, ctx, plans };
}

/** 記録済みの SHA-256（song_manifest の音源、brand のフォント）と実ファイルを照合する。 */
export async function verifyInputs(specPath: string, log: Log) {
  const { ctx } = loadSpec(specPath);
  const song = ctx.song as (typeof ctx.song & { sha256?: string }) | undefined;
  if (song?.sha256) {
    if ((await hashFile(song.audio)) !== song.sha256) throw new Error(`音源の SHA-256 が song_manifest と一致しません: ${song.audio}`);
    log(`  音源 SHA-256 一致: ${song.audio.split(/[\/]/).pop()}`);
  }
  for (const f of ctx.brand.fonts) {
    if (!f.sha256) continue;
    const p = ctx.resolvePath(ctx.brandDir, f.file);
    if ((await hashFile(p)) !== f.sha256) throw new Error(`フォントの SHA-256 が brand.json と一致しません: ${p}`);
  }
}

export async function render(specPath: string, opts: RenderOptions = {}) {
  const log = opts.log ?? console.log;
  const specAbs = resolve(specPath);
  const { spec, ctx, plans } = planAll(specAbs, opts);
  await verifyInputs(specAbs, log);
  const outRoot = opts.outDir ? resolve(opts.outDir) : join(dirname(specAbs), "out", spec.id);
  if (ctx.brand.status !== "approved") log(`  注意: brand "${ctx.brand.id}" は draft（未承認）です`);
  if (plans[0]?.provisional.length) {
    log("  注意: 仮の値を含みます（アニマティック）");
    for (const w of plans[0].provisional) log(`    - ${w}`);
  }
  const results: { file: string; skipped: boolean; pass: boolean }[] = [];

  const todo: { plan: RenderPlan; file: string; dir: string; key: string }[] = [];
  for (const plan of plans) {
    for (const job of plan.plates) plan.assets[job.asset] = await renderPlate(job, log);
    for (const job of plan.jizura) plan.assets[job.asset] = await renderJizura(job, log);
    const dir = plan.variant ? join(outRoot, plan.variant) : outRoot;
    const file = join(dir, `${plan.output.id}.${plan.output.codec === "prores" ? "mov" : "mp4"}`);
    const key = await planKey(plan);
    const sidecar = `${file}.render.json`;
    if (!opts.force && existsSync(file) && existsSync(sidecar) && JSON.parse(readFileSync(sidecar, "utf8")).key === key) {
      log(`▶ ${spec.id} ${plan.variant ?? "-"}/${plan.output.id}: 変更なし → スキップ`);
      results.push({ file, skipped: true, pass: true });
    } else {
      todo.push({ plan, file, dir, key });
    }
  }
  if (!todo.length) return results;

  const { serveUrl, cleanup } = await prepare(todo.map((t) => t.plan), log);
  try {
    for (const { plan, file, dir, key } of todo) {
      log(`▶ ${spec.id} ${plan.variant ?? "-"}/${plan.output.id}`);
      const inputProps = { plan };
      const composition = await selectComposition({ serveUrl, id: "Spec", inputProps, ...chromiumFor(plan) });
      mkdirSync(dir, { recursive: true });
      let last = -1;
      await renderMedia({
        serveUrl,
        composition,
        inputProps,
        outputLocation: file,
        ...chromiumFor(plan),
        codec: plan.output.codec,
        ...(plan.output.codec === "h264" ? { crf: 16, pixelFormat: "yuv420p" as const, colorSpace: "bt709" as const } : { proResProfile: "4444" as const }),
        audioCodec: plan.output.codec === "h264" ? "aac" : "pcm-16",
        audioBitrate: "320k",
        enforceAudioTrack: false,
        onProgress: ({ progress }) => {
          const p = Math.floor(progress * 10);
          if (p !== last) {
            last = p;
            process.stdout.write(`  ${p * 10}%${p === 10 ? "\n" : ""}`);
          }
        },
      });
      const report = qc(file, plan, { stillsDir: join(dir, `${plan.output.id}.stills`) });
      log(formatQc(report));
      writeFileSync(`${file}.render.json`, JSON.stringify({ key, spec: specAbs, variant: plan.variant, output: plan.output.id, renderedAt: new Date().toISOString() }, null, 2));
      results.push({ file, skipped: false, pass: report.pass });
    }
  } finally {
    cleanup();
  }
  return results;
}

/** 1フレームだけ PNG に。Agent が見た目を確認する最安の手段。 */
export async function still(specPath: string, at: number, opts: { output?: string; variant?: string; out?: string; log?: Log } = {}) {
  const log = opts.log ?? console.log;
  const { plans } = planAll(specPath, { outputs: opts.output ? [opts.output] : undefined, variants: opts.variant ? [opts.variant] : undefined });
  const plan = plans[0];
  const frame = Math.min(plan.durationInFrames - 1, Math.round(at * plan.fps));
  const { serveUrl, cleanup } = await prepare([plan], log);
  try {
    const inputProps = { plan };
    const composition = await selectComposition({ serveUrl, id: "Spec", inputProps, ...chromiumFor(plan) });
    const name = `${plan.specId}${plan.variant ? `.${plan.variant}` : ""}.${plan.output.id}.f${frame}.png`;
    const out = resolve(opts.out ?? join(dirname(resolve(specPath)), "out", "stills", name));
    mkdirSync(dirname(out), { recursive: true });
    await renderStill({ serveUrl, composition, inputProps, frame, output: out, ...chromiumFor(plan) });
    return out;
  } finally {
    cleanup();
  }
}
