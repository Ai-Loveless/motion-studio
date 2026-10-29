// ms — motion-studio CLI。どのプロジェクトからでも spec ファイルのパスを渡して使う。
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";
import { Brand, LocationSpec, SceneSpec } from "../spec/schema";
import { loadBrand, ROOT } from "../spec/load";
import { SpecError } from "../spec/plan";
import { planAll, render, still, verifyInputs } from "../pipeline/render";
import { findBlender } from "../pipeline/blender";
import { jizuraVersion } from "../pipeline/jizura";
import { capture, CaptureSpec } from "../capture/capture";

const HELP = `ms <command> [args]

  validate <spec.json>                 形・参照（色/書体/イージング/素材/尺）を検証
  plan     <spec.json> [--json]        解決済み RenderPlan を表示（フレーム単位）
  render   <spec.json> [--output 9x16,16x9] [--variant a,b] [--out-dir d] [--force]
                                       書き出し + QC。入力が同じなら再レンダーしない
  still    <spec.json> --at <秒> [--output id] [--variant id] [--out file.png]
                                       1フレームだけ PNG（見た目確認用）
  capture  <capture.json> [--only id,id]   サイトを台本どおり操作してスクリーンショット＋注目領域を書き出す
  align    <sections.txt> --mix 2mix.wav --inst inst.wav --out lyrics.lrc [--title t --artist a]
                                       セクション時刻つき歌詞とボーカルから、行ごとの時刻（LRC）を作る
  jizura-catalog --out <dir>           JIZURA の全部品・スタイル・雰囲気の一覧（catalog.md / catalog.json）を書き出す
  location <name.location.json> [--out-dir d]
                                       写真1枚と注釈から部屋のブロックアウトを作る（location.blend / .json / .glb / overlay.png）
                                       ショットは spec の plate レイヤーで location.blend を使う（blender/ms_previs_shot.py）
  new      <spec.json> [--template title-card|lyric-short|variant-cards] [--brand id]
                                       テンプレートから spec を作る
  brands                               登録済み brand の一覧
  schema                               schema/*.schema.json を再生成
  doctor                               ffmpeg / Blender / Remotion の状態確認
`;

function args(argv: string[]) {
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[a.slice(2)] = next;
        i++;
      } else flags[a.slice(2)] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

const list = (v: string | true | undefined) => (typeof v === "string" ? v.split(",").map((s) => s.trim()) : undefined);
const str = (v: string | true | undefined) => (typeof v === "string" ? v : undefined);

function need(p: string | undefined, what: string): string {
  if (!p) throw new SpecError(`${what} を指定してください\n\n${HELP}`);
  return p;
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, flags } = args(rest);

  switch (cmd) {
    case "validate": {
      const spec = need(pos[0], "spec ファイル");
      const { plans, ctx } = planAll(spec);
      for (const plan of plans) for (const p of Object.values(plan.assets)) if (!existsSync(p)) throw new SpecError(`素材ファイルがありません: ${p}`);
      await verifyInputs(spec, console.log);
      if (ctx.song?.durationSec !== undefined) {
        const over = plans.find((p) => p.durationInFrames / p.fps > ctx.song!.durationSec! + 1e-6);
        if (over) console.log(`  注意: 尺 ${over.durationInFrames / over.fps}s が区間 ${ctx.song.durationSec}s を超えています`);
      }
      if (ctx.brand.status !== "approved") console.log(`  注意: brand "${ctx.brand.id}" は draft（未承認）です`);
      for (const w of plans[0].provisional) console.log(`  仮: ${w}`);
      console.log(`OK  ${plans.length} 本（${plans.map((p) => `${p.variant ?? "-"}/${p.output.id}`).join(", ")}）`);
      return;
    }
    case "plan": {
      const { plans } = planAll(need(pos[0], "spec ファイル"), { outputs: list(flags.output), variants: list(flags.variant) });
      if (flags.json) console.log(JSON.stringify(plans, null, 2));
      else
        for (const p of plans) {
          console.log(`${p.specId} ${p.variant ?? "-"}/${p.output.id}  ${p.output.width}x${p.output.height} ${p.fps}fps ${p.durationInFrames}f`);
          for (const sc of p.scenes) {
            console.log(`  [scene ${sc.id}] ${sc.from}–${sc.to}（${((sc.to - sc.from) / p.fps).toFixed(2)}s）${sc.in.frames ? ` in:${sc.in.preset} ${sc.in.frames}f` : ""}${sc.provisional ? "  ※仮尺" : ""}`);
            for (const l of sc.layers) console.log(`    ${String(l.from).padStart(5)}–${String(l.to).padEnd(5)} ${l.type.padEnd(6)} ${l.id}`);
          }
          for (const l of p.layers) console.log(`  ${String(l.from).padStart(5)}–${String(l.to).padEnd(5)} ${l.type.padEnd(6)} ${l.id}`);
          for (const a of p.audio) console.log(`  audio ${a.id.padEnd(14)} ${a.from}–${a.to}${a.duck ? `  duck（${a.duck.intervals.length}区間）` : ""}`);
          if (p.captions) for (const c of p.captions.lines) console.log(`  cap   ${String(c.from).padStart(5)}–${String(c.to).padEnd(5)} ${c.text}`);
          for (const w of p.provisional) console.log(`  ※ ${w}`);
        }
      return;
    }
    case "render": {
      const results = await render(need(pos[0], "spec ファイル"), {
        outputs: list(flags.output),
        variants: list(flags.variant),
        outDir: str(flags["out-dir"]),
        force: Boolean(flags.force),
      });
      const failed = results.filter((r) => !r.pass);
      console.log(`\n${results.length} 本（書き出し ${results.filter((r) => !r.skipped).length} / スキップ ${results.filter((r) => r.skipped).length}）${failed.length ? ` — QC FAIL ${failed.length}` : ""}`);
      if (failed.length) process.exitCode = 2;
      return;
    }
    case "still": {
      const at = Number(need(str(flags.at), "--at <秒>"));
      const out = await still(need(pos[0], "spec ファイル"), at, { output: str(flags.output), variant: str(flags.variant), out: str(flags.out) });
      console.log(out);
      return;
    }
    case "capture": {
      await capture(need(pos[0], "capture 設定ファイル"), { only: list(flags.only) });
      return;
    }
    case "align": {
      const sections = need(pos[0], "セクション付き歌詞ファイル");
      const out = need(str(flags.out), "--out <lyrics.lrc>");
      let vocal = str(flags.vocal);
      if (!vocal) {
        // 2mix − インスト = ボーカル（同じ長さ・同じ頭出しの書き出しであること）
        const mix = need(str(flags.mix), "--vocal <wav>、または --mix <2mix.wav> --inst <inst.wav>");
        const inst = need(str(flags.inst), "--inst <inst.wav>");
        const { spawnSync } = await import("node:child_process");
        const { tmpdir } = await import("node:os");
        vocal = join(tmpdir(), `ms-vocal-${process.pid}.wav`);
        const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", mix, "-i", inst, "-filter_complex", "[1]volume=-1[i];[0][i]amix=inputs=2:normalize=0,pan=mono|c0=0.5*c0+0.5*c1", "-ar", "16000", vocal], { encoding: "utf8" });
        if (r.status !== 0) throw new SpecError(`ボーカルの抽出に失敗しました\n${r.stderr}`);
      }
      const { runAlign } = await import("../tools/align");
      const rows = runAlign(sections, vocal, out, { title: str(flags.title), artist: str(flags.artist) }, { minProm: flags["min-prom"] ? Number(flags["min-prom"]) : undefined });
      for (const r of rows) {
        const conf = r.text === "[間奏]" ? "" : r.gap === null ? (rows.indexOf(r) && rows[rows.indexOf(r) - 1].section === r.section ? "谷なし（文字数比で配置）← 要確認" : "無音明け") : r.gap >= 8 ? `谷 ${r.gap.toFixed(0)}dB` : `谷 ${r.gap.toFixed(0)}dB ← 要確認`;
        console.log(`${Math.floor(r.t / 60)}:${(r.t % 60).toFixed(2).padStart(5, "0")}  ${r.section.padEnd(10)} ${r.text.slice(0, 28).padEnd(30)} ${conf}`);
      }
      console.log(`\n${out}`);
      return;
    }
    case "jizura-catalog": {
      const { jizuraCatalog, catalogMarkdown } = await import("../pipeline/jizura");
      const outDir = resolve(need(str(flags.out), "--out <dir>"));
      mkdirSync(outDir, { recursive: true });
      const c = await jizuraCatalog();
      writeFileSync(join(outDir, "catalog.json"), JSON.stringify(c, null, 1));
      writeFileSync(join(outDir, "catalog.md"), catalogMarkdown(c));
      console.log(`JIZURA ${c.version}`);
      for (const [g, items] of Object.entries(c.groups)) console.log(`  ${g.padEnd(7)} ${items.length}`);
      console.log(`  styles  ${c.styles.length} / moods ${c.moods.length}
${join(outDir, "catalog.md")}`);
      return;
    }
    case "location": {
      const { buildLocation } = await import("../pipeline/location");
      const out = buildLocation(need(pos[0], "location ファイル"), { outDir: str(flags["out-dir"]) });
      console.log(`${join(out, "overlay.png")}  ← 元画像と線が重なっているかを確認`);
      return;
    }
    case "new": {
      const target = resolve(need(pos[0], "作成する spec のパス"));
      if (existsSync(target)) throw new SpecError(`既にあります: ${target}`);
      const tpl = str(flags.template) ?? "title-card";
      const src = join(ROOT, "templates", `${tpl}.spec.json`);
      if (!existsSync(src)) throw new SpecError(`テンプレート "${tpl}" はありません（${readdirSync(join(ROOT, "templates")).map((f) => f.replace(".spec.json", "")).join(", ")}）`);
      mkdirSync(dirname(target), { recursive: true });
      const json = JSON.parse(readFileSync(src, "utf8"));
      json.$schema = join(ROOT, "schema", "scene-spec.schema.json").replace(/\\/g, "/");
      if (str(flags.brand)) json.brand = str(flags.brand);
      json.id = target.split(/[\\/]/).pop()!.replace(/\.spec\.json$|\.json$/, "").toLowerCase().replace(/[^a-z0-9-]/g, "-");
      writeFileSync(target, `${JSON.stringify(json, null, 2)}\n`);
      console.log(target);
      return;
    }
    case "brands": {
      for (const id of readdirSync(join(ROOT, "brands"))) {
        if (!existsSync(join(ROOT, "brands", id, "brand.json"))) continue;
        const { brand } = loadBrand(id, ROOT);
        console.log(`${id.padEnd(20)} ${brand.status.padEnd(9)} ${brand.name}  styles: ${Object.keys(brand.type).join(", ")}`);
      }
      return;
    }
    case "schema": {
      mkdirSync(join(ROOT, "schema"), { recursive: true });
      for (const [name, schema] of [["scene-spec", SceneSpec], ["brand", Brand], ["capture", CaptureSpec], ["location", LocationSpec]] as const) {
        const file = join(ROOT, "schema", `${name}.schema.json`);
        writeFileSync(file, `${JSON.stringify(z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }), null, 2)}\n`);
        console.log(file);
      }
      return;
    }
    case "doctor": {
      const { spawnSync } = await import("node:child_process");
      const v = (c: string, a: string[]) => {
        const r = spawnSync(c, a, { encoding: "utf8" });
        return r.status === 0 ? r.stdout.split(/\r?\n/)[0] : "見つかりません";
      };
      console.log(`ffmpeg   ${v("ffmpeg", ["-version"])}`);
      console.log(`ffprobe  ${v("ffprobe", ["-version"])}`);
      const b = findBlender();
      console.log(`blender  ${b ? v(b, ["--version"]) : "見つかりません（plate レイヤーを使うときだけ必要）"}`);
      console.log(`jizura   ${jizuraVersion() ?? "見つかりません（jizura レイヤーを使うときだけ必要）"}`);
      console.log(`remotion ${JSON.parse(readFileSync(join(ROOT, "node_modules", "remotion", "package.json"), "utf8")).version}`);
      return;
    }
    default:
      console.log(HELP);
      if (cmd && cmd !== "help") process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof SpecError ? `エラー: ${e.message}` : e);
  process.exitCode = 1;
});
