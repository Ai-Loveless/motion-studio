// JIZURA 事前レンダー工程。JIZURA（https://github.com/852wa/JIZURA, MIT）のエンジンを
// 画面なしの Chrome で動かし、透過の連番 PNG を書き出してハッシュキーでキャッシュする。
// 同じ歌詞・時刻・seed・設定・JIZURA の版なら、同じ絵になる。
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import type { JizuraJob } from "../spec/plan";
import { chromePath } from "../capture/capture";
import { MS_DIR } from "./assets";

export function findJizura(): string | null {
  const dir = process.env.JIZURA_PATH ?? join(homedir(), "tools", "JIZURA");
  return existsSync(join(dir, "src")) ? dir : null;
}

let engine: { js: string; version: string } | null = null;
/** エンジン本体（src/*.js を名前順に結合。JIZURA 自身の build.py --dev と同じ作り方） */
function loadEngine() {
  if (engine) return engine;
  const dir = findJizura();
  if (!dir) throw new Error("JIZURA が見つかりません。~/tools/JIZURA に clone するか、環境変数 JIZURA_PATH を指定してください");
  const files = readdirSync(join(dir, "src")).filter((f) => f.endsWith(".js")).sort();
  const js = files.map((f) => readFileSync(join(dir, "src", f), "utf8")).join("\n");
  const rev = spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim() || "unknown";
  const ver = existsSync(join(dir, "VERSION")) ? readFileSync(join(dir, "VERSION"), "utf8").trim() : "?";
  engine = { js, version: `${ver}@${rev.slice(0, 12)}+${createHash("sha256").update(js).digest("hex").slice(0, 8)}` };
  return engine;
}

export const jizuraVersion = () => (findJizura() ? loadEngine().version : null);

const ASPECTS: [string, number][] = [["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4], ["1:1", 1], ["4:5", 4 / 5], ["21:9", 21 / 9]];

/** JIZURA の構成がレイヤーの尺より長いと末尾が切れるので知らせる。 */
function warnIfCut(cuts: { end: number }[], job: JizuraJob, log: (s: string) => void) {
  const duration = job.frameCount / job.fps;
  const lastEnd = cuts.length ? cuts[cuts.length - 1].end : 0;
  if (lastEnd > duration + 0.05) {
    log(`  注意: ${job.asset} は最後のカットが ${lastEnd.toFixed(2)}s まで続きますが、レイヤーは ${duration.toFixed(2)}s で終わります（末尾が切れます）`);
  }
}

/** 連番ディレクトリの絶対パスを返す。キャッシュがあればエンジンを起動しない。 */
export async function renderJizura(job: JizuraJob, log: (s: string) => void): Promise<string> {
  const { js, version } = loadEngine();
  const key = createHash("sha256").update(JSON.stringify({ job, version })).digest("hex").slice(0, 16);
  const dir = join(MS_DIR, "cache", "jizura", key);
  // 完成の印は cuts.json（最後に書く）。フォルダの改名で完成を表すと、Windows では他のプロセスが
  // フォルダを開いているだけで失敗するので、改名はしない。`.tmp` は旧形式の作業フォルダ（あれば続きに使う）
  const isDone = (d: string) => existsSync(join(d, "cuts.json")) && readdirSync(d).filter((f) => f.endsWith(".png")).length === job.frameCount;
  for (const d of [dir, `${dir}.tmp`]) {
    if (isDone(d)) {
      log(`  jizura ${job.asset}: キャッシュ使用 (${key})`);
      warnIfCut(JSON.parse(readFileSync(join(d, "cuts.json"), "utf8")).cuts, job, log);
      return d;
    }
  }
  const tmp = existsSync(`${dir}.tmp`) ? `${dir}.tmp` : dir;
  mkdirSync(tmp, { recursive: true });
  // 中断しても続きから描けるようにする（各フレームは時刻だけで決まるので、途中から描いても同じ絵になる）。
  // 最後の1枚は書きかけの可能性があるので描き直す
  const have = readdirSync(tmp).filter((f) => /^\d{4,}\.png$/.test(f)).length;
  const resumeFrom = Math.max(0, have - 1);
  log(`  jizura ${job.asset}: レンダー中 (${job.frameCount}f${resumeFrom ? `、${resumeFrom}f から再開` : ""}, JIZURA ${version})`);

  // 枠の縦横比にいちばん近い JIZURA の画面比を選ぶ（合わない分は fit で収める）
  const ratio = job.width / job.height;
  const aspect = ASPECTS.reduce((a, b) => (Math.abs(Math.log(b[1] / ratio)) < Math.abs(Math.log(a[1] / ratio)) ? b : a))[0];
  const duration = job.frameCount / job.fps;
  const project: Record<string, unknown> & { fx?: object; timing: object } = {
    ...job.options,
    lyrics: job.lines.map((l) => l.text.replace(/\n/g, " ")).join("\n"),
    seed: job.seed,
    ...(job.style ? { style: job.style } : {}),
    ...(job.mood ? { mood: job.mood } : {}),
    aspect,
    fps: job.fps,
    keyBg: "off",
    ...(job.overrides ? { overrides: { ...((job.options.overrides as object) ?? {}), ...job.overrides } } : {}),
    timing: { bpm: job.beat?.bpm ?? 0, offset: 0, snap: Boolean(job.beat), tail: 0.9, lineScale: 1, lineTimes: Object.fromEntries(job.lines.map((l, i) => [i, l.t])) },
  };

  const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
  try {
    const page = await browser.newPage();
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(String(e)));
    await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body><canvas id="c"></canvas></body></html>');
    // tsx が関数に差し込む補助 __name は、ページ側には無いので用意しておく
    await page.addScriptTag({ content: "globalThis.__name = (f) => f;" });
    await page.addScriptTag({ content: js });
    const info = await page.evaluate(
      async ({ project, beat, duration, width, height }) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const J = (window as any).J;
        const p = Object.assign(J.defaultProject(), project);
        p.fx = Object.assign(J.defaultProject().fx, project.fx || {});
        p.timing = Object.assign(J.defaultProject().timing, project.timing);

        // 指定された部品名が実在するか（無い名前は黙って無視されてしまうので、ここで止める）
        const REG: Record<string, string> = { layout: "layout", enter: "enter", hold: "hold", exit: "exit", treat: "treat", bg: "bg", cam: "cam", trans: "trans" };
        const bad: string[] = [];
        for (const [line, ov] of Object.entries((p.overrides || {}) as Record<string, Record<string, unknown>>)) {
          for (const [k, g] of Object.entries(REG)) if (ov[k] && !J.registry(g)[ov[k] as string]) bad.push(`${line} 行目 ${k}: "${ov[k]}"`);
          for (const d of (ov.decor as string[]) || []) if (!J.registry("decor")[d]) bad.push(`${line} 行目 decor: "${d}"`);
        }
        if (bad.length) return { error: `JIZURA に無い部品名です（ms jizura-catalog で一覧を確認）: ${bad.join(", ")}` };
        if (p.style && !J.STYLES[p.style]) return { error: `JIZURA に無いスタイルです: "${p.style}"（${J.STYLE_ORDER.join(", ")}）` };

        // 雰囲気: JIZURA の「おまかせ」と同じ考え方を、乱数なしで適用する。
        // 動きの強さなどは雰囲気ごとの範囲の中央値、部品はその雰囲気のタグが付いたもの＋定番に絞る
        if (p.mood) {
          const M = J.MOODS[p.mood];
          if (!M) return { error: `JIZURA に無い雰囲気です: "${p.mood}"（${Object.keys(J.MOODS).join(", ")}）` };
          if (M.set) p[M.set] = true;
          for (const k of Object.keys(M.fx)) if (!(project.fx && k in project.fx)) p.fx[k] = +((M.fx[k][0] + M.fx[k][1]) / 2).toFixed(2);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const moodSetOk = (d: any) => !(d && d.set) || !Object.values(J.MOODS).some((m: any) => m.set === d.set) || M.set === d.set;
          const MIN: Record<string, number> = { layout: 6, enter: 5, exit: 5, hold: 3, decor: 6, treat: 4, bg: 4, cam: 3, fx: 4, trans: 3 };
          const enabled: Record<string, Record<string, boolean>> = {};
          for (const g of J.GROUP_KEYS as string[]) {
            const reg = J.registry(g);
            const order = (J.order(g) as string[]).filter((k) => !(reg[k] || {}).special && (!J.randomOk || J.randomOk(p, g, k)) && moodSetOk(reg[k]));
            const hand: string[] = ["layout", "enter", "exit"].includes(g) && Array.isArray(M[g]) ? M[g] : [];
            const prefer = new Set<string>([...hand, ...(J.taggedWith(g, p.mood) as string[])]);
            const on: Record<string, boolean> = {};
            for (const k of J.order(g) as string[]) on[k] = false;
            let n = 0;
            for (const k of order) if (prefer.has(k)) (on[k] = true), n++;
            for (const k of order) {
              if (n >= Math.min(MIN[g] || 3, order.length)) break;
              if (!on[k]) (on[k] = true), n++;
            }
            enabled[g] = on;
          }
          enabled.enter.cut = true;
          enabled.exit.cut = true;
          enabled.treat.none = true;
          enabled.bg.none = true;
          enabled.cam.push = true;
          for (const k of M.noHold || []) if (k in enabled.hold) enabled.hold[k] = false;
          enabled.hold.still = true;
          // spec の options.enabled があれば、その上に重ねる
          for (const g of Object.keys((project.enabled as object) || {})) Object.assign(enabled[g], (project.enabled as Record<string, Record<string, boolean>>)[g]);
          p.enabled = enabled;
        }
        const audio = { duration, beats: beat ? J.beatGrid(beat.bpm, beat.offset, duration) : [] };
        const plan = J.plan(p, audio);
        await J.ensureFonts(p.lyrics + (p.title || "") + "0123456789XYLINEREC:/.・【】No", null);
        await document.fonts.ready;
        const scale = Math.min(width / plan.W, height / plan.H);
        const c = document.getElementById("c") as HTMLCanvasElement;
        c.width = Math.round(plan.W * scale);
        c.height = Math.round(plan.H * scale);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).__ms = { plan, scale, r: new J.Renderer(), ctx: c.getContext("2d"), c };
        return {
          error: null as string | null,
          w: c.width as number,
          h: c.height as number,
          planDuration: plan.duration as number,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          cuts: plan.cuts.map((x: any) => ({ text: x.text, start: x.start, end: x.end, layout: x.layout, enter: x.enter, hold: x.hold, exit: x.exit, decor: (x.decor || []).map((d: any) => d.id), treat: x.treat, bg: x.bg, cam: x.cam, trans: x.trans })) as { text: string; start: number; end: number }[],
        };
      },
      { project, beat: job.beat, duration, width: job.width, height: job.height },
    );
    if (info.error !== null || !("cuts" in info)) throw new Error(info.error ?? "JIZURA の初期化に失敗しました");
    if (problems.length) throw new Error(`JIZURA の初期化でエラー: ${problems[0]}`);
    warnIfCut(info.cuts ?? [], job, log);

    const CHUNK = 8;
    for (let i = resumeFrom; i < job.frameCount; i += CHUNK) {
      const n = Math.min(CHUNK, job.frameCount - i);
      const frames = await page.evaluate(
        ({ i, n, fps, transparent }) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const m = (window as any).__ms;
          const out: string[] = [];
          for (let k = 0; k < n; k++) {
            m.ctx.setTransform(1, 0, 0, 1, 0, 0);
            m.ctx.clearRect(0, 0, m.c.width, m.c.height);
            m.r.frame(m.ctx, m.plan, (i + k) / fps, { scale: m.scale, transparent });
            out.push(m.c.toDataURL("image/png").slice(22));
          }
          return out;
        },
        { i, n, fps: job.fps, transparent: job.transparent },
      );
      frames.forEach((b64, k) => writeFileSync(join(tmp, `${String(i + k + 1).padStart(4, "0")}.png`), Buffer.from(b64, "base64")));
    }
    if (problems.length) throw new Error(`JIZURA の描画でエラー: ${problems[0]}`);
    // どの部品が選ばれたかの記録（Agent が構成を確認する用。PNG の枚数判定には影響しない）
    writeFileSync(join(tmp, "cuts.json"), JSON.stringify({ version, aspect, size: [info.w, info.h], planDuration: info.planDuration, cuts: info.cuts }, null, 2));
  } finally {
    await browser.close();
  }
  return tmp;
}

export type JizuraCatalog = {
  version: string;
  groups: Record<string, { key: string; name: string; tags: string[]; needs: string | null }[]>;
  styles: { key: string; name: string; desc: string; needs: string | null }[];
  moods: { key: string; name: string; fx: Record<string, [number, number]>; needs: string | null }[];
  themes: { key: string; name: string; moods: string[] }[];
  fxDefaults: Record<string, unknown>;
};

/** エンジンに登録されている全部品・スタイル・雰囲気を読み出す（技法の辞書の元データ）。 */
export async function jizuraCatalog(): Promise<JizuraCatalog> {
  const { js, version } = loadEngine();
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><html><body></body></html>");
    // tsx が関数に差し込む補助 __name は、ページ側には無いので用意しておく
    await page.addScriptTag({ content: "globalThis.__name = (f) => f;" });
    await page.addScriptTag({ content: js });
    const data = await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const J = (window as any).J;
      // その部品がおまかせで選ばれるのに必要なスイッチ（rules で名指しすればスイッチなしでも使える）
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const needs = (d: any) => (d.set ? d.set : d.wa ? "wa" : d.extra ? "extra" : null);
      const groups: Record<string, { key: string; name: string; tags: string[]; needs: string | null }[]> = {};
      for (const g of J.GROUP_KEYS as string[]) {
        groups[g] = (J.order(g) as string[])
          .filter((k) => !(J.registry(g)[k] || {}).special)
          .map((k) => ({ key: k, name: J.registry(g)[k].name || k, tags: J.registry(g)[k].tags || [], needs: needs(J.registry(g)[k]) }));
      }
      return {
        groups,
        styles: (J.STYLE_ORDER as string[]).map((k) => ({ key: k, name: J.STYLES[k].name || k, desc: J.STYLES[k].desc || "", needs: needs(J.STYLES[k]) })),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        moods: Object.entries(J.MOODS as Record<string, any>).map(([k, m]) => ({ key: k, name: m.name, fx: m.fx, needs: m.set || null })),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        themes: Object.entries(J.THEMES as Record<string, any>).map(([k, t]) => ({ key: k, name: t.name, moods: t.moods })),
        fxDefaults: J.defaultProject().fx,
      };
    });
    return { version, ...data };
  } finally {
    await browser.close();
  }
}

const GROUP_LABEL: Record<string, string> = {
  layout: "レイアウト（文字の組み方）",
  enter: "入り（登場）",
  hold: "止め（表示中の動き）",
  exit: "抜け（退場）",
  decor: "装飾",
  treat: "文字の加工",
  bg: "背景グラフィック",
  cam: "カメラ",
  fx: "画面効果",
  trans: "カット間のつなぎ",
};

export function catalogMarkdown(c: JizuraCatalog): string {
  const out: string[] = [`# JIZURA 部品カタログ（自動生成）`, ``, `- JIZURA ${c.version}`, `- \`ms jizura-catalog\` で再生成する。手で編集しない`, `- 「要」は、おまかせで選ばれるのに必要なスイッチ（\`options\` に \`{"extra": true}\` など）。\`rules\` で名指しすればスイッチなしでも使える`, `- タグは合う雰囲気: glitch / calm / pop / graphic / editorial / emotional / horror`, ``];
  out.push(`## スタイル（${c.styles.length}）`, ``, `| key | 名前 | 説明 | 要 |`, `|---|---|---|---|`);
  for (const s of c.styles) out.push(`| \`${s.key}\` | ${s.name} | ${s.desc} | ${s.needs ?? ""} |`);
  out.push(``, `## 雰囲気（mood）`, ``, `| key | 名前 | 動き | グリッチ | 色ズレ | 装飾 | 細かさ | 要 |`, `|---|---|---|---|---|---|---|---|`);
  const r = (v?: [number, number]) => (v ? `${v[0]}–${v[1]}` : "");
  for (const m of c.moods) out.push(`| \`${m.key}\` | ${m.name} | ${r(m.fx.motion)} | ${r(m.fx.glitch)} | ${r(m.fx.chroma)} | ${r(m.fx.decor)} | ${r(m.fx.density)} | ${m.needs ?? ""} |`);
  for (const [g, items] of Object.entries(c.groups)) {
    out.push(``, `## ${GROUP_LABEL[g] ?? g} — \`${g}\`（${items.length}）`, ``, `| key | 名前 | タグ | 要 |`, `|---|---|---|---|`);
    for (const it of items) out.push(`| \`${it.key}\` | ${it.name} | ${it.tags.join(" ")} | ${it.needs ?? ""} |`);
  }
  return `${out.join("\n")}\n`;
}
