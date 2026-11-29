// Spec → RenderPlan のコンパイル（純関数）。時刻はフレーム、色は hex、素材は論理名に解決する。
// Remotion 側は RenderPlan だけを見る。判断はここで終わらせ、描画側では何も決めない。
import type { Anim, AudioTrack, Brand, Focus, Layer, SceneSpec, Time } from "./schema";
import { Anim3D, PRESET_SIZES } from "./schema";
import { followKeys, placeLyrics, type LyricPlaced } from "./lyrics3d";

export type Bezier = [number, number, number, number];
export type PlanAnim = {
  preset: Anim["preset"];
  frames: number; // by: "char" のときは1文字あたり
  bezier: Bezier;
  by?: "char"; // 枠全体のときは持たない
  staggerFrames?: number; // 1文字ごとのずれ（小数可）
};
/** 拍の脈動。フレームはレイヤー先頭基準（小数可） */
export type PlanPulse = { firstFrame: number; periodFrames: number; scale: number; opacity: number; decay: number };
export type NBox = { x: number; y: number; w: number; h: number };

export type PlanLayerCommon = {
  id: string;
  from: number; // 親（全体 or シーン）先頭からのフレーム
  to: number; // 排他
  box: NBox;
  opacity: number;
  in: PlanAnim;
  out: PlanAnim;
  pulse: PlanPulse | null;
};

export type PlanTextStyle = {
  family: string; // CSS font-family の値（予備書体込み）
  weight: number;
  sizePx: number;
  lineHeight: number;
  tracking: number;
  color: string;
  shadow?: string;
};

export type PlanScreen = {
  type: "screen";
  asset: string;
  imgW: number;
  imgH: number;
  /** 表示中の元画像の領域（正規化）。フレームはレイヤー先頭基準 */
  camera: { frame: number; box: NBox; bezier: Bezier }[];
  cursor: { frame: number; x: number; y: number; click: boolean; bezier: Bezier }[];
  callouts: { from: number; to: number; box: NBox; label?: string; color: string }[];
  background: string;
  accent: string;
  /** レイヤー枠の出力上のピクセル寸法（カメラ計算用） */
  pxW: number;
  pxH: number;
  cursorPx: number;
  label: PlanTextStyle | null;
};

export type V3 = [number, number, number];
export type PlanAnim3D = {
  preset: "none" | "fade" | "fly" | "slam" | "drop" | "spin" | "shatter";
  frames: number;
  bezier: Bezier;
  by?: "char";
  staggerFrames?: number;
  amount: number;
};
/** scene3d の中の物。from / to はレイヤー先頭基準のフレーム */
export type PlanItem3D = { id: string; from: number; to: number; opacity: number } & (
  | {
      kind: "text";
      text: string;
      family: string;
      weight: number;
      tracking: number;
      lineHeight: number;
      color: string;
      at: V3;
      rot: V3;
      size: number;
      depth: number;
      in: PlanAnim3D;
      out: PlanAnim3D;
      pulse: PlanPulse | null; // フレームは物の先頭基準
    }
  | { kind: "points"; count: number; box: V3; at: V3; size: number; color: string; driftPerFrame: V3 }
  | { kind: "grid"; at: V3; rot: V3; size: [number, number]; step: number; color: string; driftPerFrame: number }
  | { kind: "rain"; count: number; box: V3; at: V3; length: number; fallPerFrame: number; slant: number; color: string }
);
export type PlanCamKey = { frame: number; pos: V3; look: V3; roll: number; fov: number; bezier: Bezier; cut: boolean };
export type PlanScene3D = {
  type: "scene3d";
  keys: PlanCamKey[]; // 1つ以上、frame の昇順
  shake: { frame: number; frames: number; amp: number; freq: number }[];
  camPulse: { firstFrame: number; periodFrames: number; push: number; decay: number } | null;
  items: PlanItem3D[];
  seed: number;
  fade: [number, number] | null;
  pxW: number;
  pxH: number;
  fps: number;
};

export type PlanLayer = PlanLayerCommon &
  (
    | PlanScene3D
    | { type: "solid"; color: string }
    | { type: "image"; asset: string; fit: string }
    | { type: "video"; asset: string; fit: string; trimStartFrames: number; volume: number }
    | { type: "text"; text: string; style: PlanTextStyle; align: string; valign: string }
    | { type: "lyrics"; lines: { from: number; to: number; text: string }[]; style: PlanTextStyle; align: string; valign: string }
    | { type: "plate"; asset: string; fit: string; frameCount: number } // asset は連番ディレクトリ
    | PlanScreen
  );

export type PlanScene = {
  id: string;
  from: number;
  to: number;
  in: PlanAnim;
  background: string | null;
  layers: PlanLayer[];
  provisional: boolean; // ナレーション未収録で尺を見積もった
};

export type PlanAudio = {
  id: string;
  asset: string;
  from: number;
  to: number;
  trimStartFrames: number;
  volume: number;
  fadeInFrames: number;
  fadeOutFrames: number;
  /** ナレーション区間で下げる（null なら下げない） */
  duck: { intervals: [number, number, number][]; rampFrames: number } | null; // [開始, 終了, 倍率]
};

export type RenderPlan = {
  specId: string;
  variant: string | null;
  output: { id: string; width: number; height: number; codec: "h264" | "prores" };
  fps: number;
  durationInFrames: number;
  safeArea: number;
  audio: PlanAudio[];
  fonts: { family: string; weight: string; asset: string }[];
  /** シーンの外のレイヤー（全体基準。シーンより手前に描く） */
  layers: PlanLayer[];
  scenes: PlanScene[];
  captions: {
    lines: { from: number; to: number; text: string }[];
    style: PlanTextStyle;
    box: NBox;
    align: string;
    valign: string;
    in: PlanAnim;
    out: PlanAnim;
    backdrop: string | null;
  } | null;
  /** 素材の論理名 → 実ファイルの絶対パス（render 時にステージングされる） */
  assets: Record<string, string>;
  /** Blender 事前レンダーの依頼 */
  plates: PlateJob[];
  /** JIZURA 事前レンダーの依頼 */
  jizura: JizuraJob[];
  /** 仮の値で組んだ箇所（ナレーション未収録など）。空なら本番書き出し可 */
  provisional: string[];
  /** QC の基準値 */
  qc: { targetLufs: number; maxTruePeak: number; hasAudio: boolean };
};

export type PlateJob = {
  asset: string;
  blend: string;
  script?: string;
  params: Record<string, string | number | boolean>;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
  transparent: boolean;
};

export type JizuraJob = {
  asset: string;
  lines: { t: number; text: string }[]; // 秒（レイヤー先頭基準）
  seed: number;
  style?: string;
  mood?: string;
  options: Record<string, unknown>;
  /** 行番号 → 技法の指定（rules を解決したもの） */
  overrides?: Record<number, Record<string, unknown>>; // 空のときは持たない（指定なしの素材のキャッシュキーを変えないため）
  width: number;
  height: number;
  fps: number;
  frameCount: number;
  transparent: boolean;
  /** 拍グリッド（カットを拍に寄せる）。offset はレイヤー先頭から最初の拍までの秒 */
  beat: { bpm: number; offset: number } | null;
};

export class SpecError extends Error {}

export type SongResolution = { audio: string; bpm?: number; startSec: number; durationSec?: number };

export type CompileContext = {
  brand: Brand;
  /** brand.json のあるディレクトリ（フォントの相対パス解決用） */
  brandDir: string;
  /** spec ファイルのあるディレクトリ（素材の相対パス解決用） */
  specDir: string;
  resolvePath: (base: string, p: string) => string;
  song?: SongResolution;
  /** 音声・動画の長さ（秒）。ファイルが無ければ null */
  mediaDuration?: (abs: string) => number | null;
  /** 画像の画素寸法 */
  imageSize?: (abs: string) => [number, number];
  /** 時刻付き歌詞（LRC）の行。時刻は秒 */
  lrc?: (abs: string) => { t: number; text: string }[];
  /** `ms capture` が書いた注目領域（正規化）。無ければ {} */
  regions?: (absPng: string) => Record<string, NBox>;
};

export function outputsOf(spec: SceneSpec) {
  return spec.outputs.map((o) =>
    typeof o === "string" ? { id: o, width: PRESET_SIZES[o][0], height: PRESET_SIZES[o][1], codec: "h264" as const } : o,
  );
}

export function variantsOf(spec: SceneSpec): ({ id: string; vars: Record<string, string | number> } | null)[] {
  return spec.variants?.length ? spec.variants : [null];
}

/** ${name} を置換。未定義の変数はエラー（黙って残さない）。 */
export function substitute<T>(value: T, vars: Record<string, string | number>): T {
  if (typeof value === "string") {
    return value.replace(/\$\{([\w-]+)\}/g, (_, k: string) => {
      if (!(k in vars)) throw new SpecError(`変数 \${${k}} が vars / variant に定義されていません`);
      return String(vars[k]);
    }) as T;
  }
  if (Array.isArray(value)) return value.map((v) => substitute(v, vars)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, substitute(v, vars)])) as T;
  }
  return value;
}

export function toSeconds(t: Time, timing: { bpm?: number; beatOffset: number; beatsPerBar: number }): number {
  if (typeof t === "number") return t;
  if (!timing.bpm) throw new SpecError("拍・小節で時刻を指定するには timing.bpm（または song）が必要です");
  const beats = "beat" in t ? t.beat : t.bar * timing.beatsPerBar;
  return timing.beatOffset + (beats * 60) / timing.bpm;
}

/** テロップを "／" か改行で分け、文字数に比例して区間を配る。 */
export function splitCaption(text: string, from: number, to: number) {
  const parts = text.split(/[／\n]/).map((s) => s.trim()).filter(Boolean);
  const total = parts.reduce((n, p) => n + [...p].length, 0) || 1;
  let cur = from;
  return parts.map((p, i) => {
    const end = i === parts.length - 1 ? to : cur + Math.round(((to - from) * [...p].length) / total);
    const line = { from: cur, to: end, text: p };
    cur = end;
    return line;
  });
}

/**
 * 注目領域（元画像の画素）を、余白を足して枠の縦横比に合わせたカメラ矩形（正規化）にする。
 * 画像内に収まるならずらして収め、収まらない（全体表示で比率が違う）なら中央に置いて余白を出す。
 */
export function fitCamera(region: NBox, marginRatio: number, img: [number, number], aspect: number): NBox {
  const [iw, ih] = img;
  let w = region.w * iw;
  let h = region.h * ih;
  const m = Math.min(w, h) * marginRatio;
  w += m * 2;
  h += m * 2;
  const cx = (region.x + region.w / 2) * iw;
  const cy = (region.y + region.h / 2) * ih;
  if (w / h < aspect) w = h * aspect;
  else h = w / aspect;
  let x = cx - w / 2;
  let y = cy - h / 2;
  if (w <= iw && h <= ih) {
    x = Math.min(Math.max(x, 0), iw - w);
    y = Math.min(Math.max(y, 0), ih - h);
  } else {
    // 画像より大きい: どちらかの辺を画像に合わせ、中央寄せ（余白は background 色）
    if (w > iw && h <= ih) {
      y = Math.min(Math.max(y, 0), ih - h);
      x = (iw - w) / 2;
    } else if (h > ih && w <= iw) {
      x = Math.min(Math.max(x, 0), iw - w);
      y = (ih - h) / 2;
    } else {
      x = (iw - w) / 2;
      y = (ih - h) / 2;
    }
  }
  return { x: x / iw, y: y / ih, w: w / iw, h: h / ih };
}

export function compile(
  rawSpec: SceneSpec,
  ctx: CompileContext,
  outputId: string,
  variantId: string | null,
): RenderPlan {
  const variant = variantsOf(rawSpec).find((v) => (v?.id ?? null) === variantId);
  if (variant === undefined) throw new SpecError(`variant "${variantId}" は spec にありません`);
  const vars = { ...rawSpec.vars, ...(variant?.vars ?? {}) };
  const spec = substitute({ ...rawSpec, vars: {}, variants: undefined }, vars) as SceneSpec;
  const output = outputsOf(spec).find((o) => o.id === outputId);
  if (!output) throw new SpecError(`output "${outputId}" は spec にありません`);

  const { brand } = ctx;
  const fps = spec.timing.fps ?? brand.motion.fps;
  const timing = { ...spec.timing, bpm: spec.timing.bpm ?? ctx.song?.bpm };
  const sec = (t: Time) => toSeconds(t, timing);
  const frame = (t: Time) => Math.round(sec(t) * fps);
  const f = (s: number) => Math.round(s * fps);
  const provisional: string[] = [];
  const path = (p: string) => ctx.resolvePath(ctx.specDir, p);

  const minSide = Math.min(output.width, output.height);
  const assets: Record<string, string> = {};
  // 論理名はパスから決める（複数 plan を1つの public ディレクトリに並べても衝突しない）
  const addAsset = (abs: string) => {
    const name = `a-${fnv1a(abs)}${extOf(abs)}`;
    assets[name] = abs;
    return name;
  };

  const color = (c: string | undefined, fallback: string): string => {
    const v = c ?? fallback;
    if (v.startsWith("$")) {
      const hex = brand.colors[v.slice(1)];
      if (!hex) throw new SpecError(`色トークン ${v} が brand "${brand.id}" にありません`);
      return hex;
    }
    return v;
  };

  const bezier = (name?: string): Bezier => {
    const key = name ?? brand.motion.defaultEase;
    const b = brand.motion.easing[key];
    if (!b) throw new SpecError(`イージング "${key}" が brand "${brand.id}" にありません`);
    return b;
  };

  const anim = (a: Anim | undefined, fallback: Anim | undefined): PlanAnim => {
    const src = a ?? fallback ?? { preset: "none" as const };
    const dur = src.dur !== undefined ? frame(src.dur) : f(brand.motion.duration.base ?? 0.4);
    const base: PlanAnim = { preset: src.preset, frames: src.preset === "none" ? 0 : dur, bezier: bezier(src.ease) };
    if (src.by !== "char" || src.preset === "none") return base;
    return { ...base, by: "char", staggerFrames: (src.stagger !== undefined ? sec(src.stagger) : 0.04) * fps };
  };
  const TEXT_ONLY = ["track", "mask-up", "mask-down"];

  const usedFonts = new Set<Brand["fonts"][number]>();
  const textStyle = (styleName: string, c: string | undefined): PlanTextStyle => {
    const s = brand.type[styleName];
    if (!s) throw new SpecError(`文字スタイル "${styleName}" が brand "${brand.id}" にありません`);
    for (const fam of [s.family, brand.fallback].filter((x): x is string => Boolean(x))) {
      const w = fam === s.family ? s.weight : undefined;
      const hit = brand.fonts.filter((ft) => ft.family === fam && (w === undefined || covers(ft.weight, w)));
      if (!hit.length) throw new SpecError(`文字スタイル "${styleName}" の書体 ${fam}${w ? `@${w}` : ""} が brand.fonts にありません`);
      for (const ft of hit) usedFonts.add(ft);
    }
    return {
      family: [s.family, brand.fallback].filter(Boolean).map((x) => `"${x}"`).join(", "),
      weight: s.weight,
      sizePx: Math.round(s.size * minSide),
      lineHeight: s.lineHeight,
      tracking: s.tracking,
      color: color(c ?? s.color, "#ffffff"),
      shadow: s.shadow,
    };
  };

  const accent = color(brand.accent, "#ff5a5a");
  const plates: PlateJob[] = [];
  const jizura: JizuraJob[] = [];

  /** レイヤー1枚を、長さ span（フレーム）の親の中に置く */
  /** origin は親（全体なら 0、シーンならシーンの先頭）の全体基準フレーム。拍の位置合わせに使う */
  const compileLayer = (l: Layer, span: number, where: string, origin = 0): PlanLayer => {
    const from = l.start !== undefined ? frame(l.start) : 0;
    const to = l.end !== undefined ? frame(l.end) : span;
    if (from >= to) throw new SpecError(`${where} layer "${l.id}": start が end 以降です`);
    if (to > span) throw new SpecError(`${where} layer "${l.id}": end（${to}f）が親の尺（${span}f）を超えています`);
    const isText = l.type === "text" || l.type === "lyrics";
    const box = l.box ?? { x: 0, y: 0, w: 1, h: 1 };
    for (const [key, a] of [["in", l.in], ["out", l.out]] as const) {
      if (!a || isText) continue;
      if (TEXT_ONLY.includes(a.preset)) throw new SpecError(`${where} layer "${l.id}": ${key} の "${a.preset}" は text / lyrics 専用です`);
      if (a.by === "char") throw new SpecError(`${where} layer "${l.id}": ${key} の by: "char" は text / lyrics 専用です`);
    }
    /** 拍の周期と、基準フレーム（全体基準 base）から見た最初の拍の位置 */
    const beatGrid = (p: { every: number; offset: number }, base: number, what: string) => {
      if (!timing.bpm) throw new SpecError(`${where} layer "${l.id}": ${what} には timing.bpm（または song）が必要です`);
      const beatSec = 60 / timing.bpm;
      const periodFrames = p.every * beatSec * fps;
      let firstFrame = (timing.beatOffset + p.offset * beatSec) * fps - base;
      // 基準より前の拍から数え始めても、位相は同じ（前の分を周期の整数倍で進める）
      if (firstFrame < 0) firstFrame += Math.ceil(-firstFrame / periodFrames - 1e-9) * periodFrames;
      return { firstFrame, periodFrames };
    };
    const pulseOf = (p: Layer["pulse"], base: number): PlanPulse | null =>
      p ? { ...beatGrid(p, base, "pulse"), scale: p.scale, opacity: p.opacity, decay: p.decay } : null;
    const pulse = pulseOf(l.pulse, origin + from);
    const common: PlanLayerCommon = {
      id: l.id,
      from,
      to,
      box,
      opacity: l.opacity ?? 1,
      in: anim(l.in, isText ? brand.motion.defaultIn : undefined),
      out: anim(l.out, isText ? brand.motion.defaultOut : undefined),
      pulse,
    };
    switch (l.type) {
      case "solid":
        return { ...common, type: "solid", color: color(l.color, "#000000") };
      case "image":
        return { ...common, type: "image", asset: addAsset(path(l.src)), fit: l.fit };
      case "video":
        return { ...common, type: "video", asset: addAsset(path(l.src)), fit: l.fit, trimStartFrames: f(l.trimStart), volume: l.volume };
      case "text":
        return { ...common, type: "text", text: l.text, style: textStyle(l.style, l.color), align: l.align, valign: l.valign };
      case "lyrics": {
        const lines = l.lines.map((ln, i) => {
          const lf = frame(ln.t);
          const next = l.lines[i + 1];
          const lt = ln.end !== undefined ? frame(ln.end) : next ? frame(next.t) : to;
          if (lf >= lt) throw new SpecError(`${where} layer "${l.id}" の ${i + 1} 行目: 表示区間が 0 以下です`);
          return { from: lf - from, to: lt - from, text: ln.text };
        });
        return { ...common, type: "lyrics", lines, style: textStyle(l.style, l.color), align: l.align, valign: l.valign };
      }
      case "plate": {
        const asset = `plate-${l.id}-${fnv1a(JSON.stringify([l.blend, l.script, l.params, output.width, output.height, fps, box]))}`;
        plates.push({
          asset,
          blend: path(l.blend),
          script: l.script ? path(l.script) : undefined,
          params: l.params,
          width: Math.round(output.width * box.w),
          height: Math.round(output.height * box.h),
          fps,
          frameCount: to - from,
          transparent: l.transparent,
        });
        return { ...common, type: "plate", asset, fit: l.fit, frameCount: to - from };
      }
      case "jizura": {
        const width = Math.round(output.width * box.w);
        const height = Math.round(output.height * box.h);
        // 歌詞の時刻は lyrics レイヤーと同じく親（全体 or シーン）基準。エンジンにはレイヤー先頭基準で渡す
        const r3 = (v: number) => Math.round(v * 1000) / 1000;
        let lines = l.lines.map((ln) => ({ t: r3(sec(ln.t) - from / fps), text: ln.text }));
        if (l.lrc) {
          if (!ctx.lrc) throw new SpecError("lrc の読み込みが使えません");
          const shift = (ctx.song?.startSec ?? 0) + from / fps;
          const len = (to - from) / fps;
          const all = ctx.lrc(path(l.lrc)).map((x) => ({ t: r3(x.t - shift), text: x.text }));
          // 範囲の直前から歌い始めている行は、頭（0秒）に寄せて残す
          const before = all.filter((x) => x.t < 0).pop();
          const inside = all.filter((x) => x.t >= 0 && x.t < len);
          lines = [...(before && before.text !== "[間奏]" && (!inside.length || inside[0].t > 1) ? [{ t: 0, text: before.text }] : []), ...inside];
        }
        if (!lines.length) throw new SpecError(`${where} layer "${l.id}": 歌詞がありません（lines か lrc を指定。lrc の場合は範囲内に行があるか確認）`);
        if (lines[0].t < 0) throw new SpecError(`${where} layer "${l.id}": 最初の歌詞がレイヤーの start より前です`);
        if (lines.some((ln, i) => i > 0 && ln.t <= lines[i - 1].t)) throw new SpecError(`${where} layer "${l.id}": lines の時刻が昇順ではありません`);
        let beat: JizuraJob["beat"] = null;
        if (timing.bpm && l.snap) {
          const period = 60 / timing.bpm;
          const startSec = from / fps;
          beat = { bpm: timing.bpm, offset: (((timing.beatOffset - startSec) % period) + period) % period };
        }
        const overrides: Record<number, Record<string, unknown>> = {};
        for (const [ri, rule] of l.rules.entries()) {
          const lo = rule.range ? sec(rule.range[0]) - from / fps : 0;
          const hi = rule.range ? sec(rule.range[1]) - from / fps : 0;
          const hits = lines.map((ln, i) => i).filter((i) => (rule.match ? lines[i].text.includes(rule.match) : lines[i].t >= lo - 1e-6 && lines[i].t < hi));
          if (!hits.length) throw new SpecError(`${where} layer "${l.id}" の rules[${ri}]: 当てはまる行がありません（${rule.match ? `match "${rule.match}"` : "range"}）`);
          for (const i of hits) overrides[i] = { ...overrides[i], ...rule.use };
        }
        const job = { lines, seed: l.seed, style: l.style, mood: l.mood, options: l.options, ...(Object.keys(overrides).length ? { overrides } : {}), width, height, fps, frameCount: to - from, transparent: l.transparent, beat };
        const asset = `jizura-${l.id}-${fnv1a(JSON.stringify(job))}`;
        jizura.push({ asset, ...job });
        return { ...common, type: "plate", asset, fit: l.fit, frameCount: to - from };
      }
      case "scene3d": {
        const anim3 = (a: import("zod").infer<typeof Anim3D> | undefined, fallbackDur: number): PlanAnim3D => {
          if (!a || a.preset === "none") return { preset: "none", frames: 0, bezier: bezier(undefined), amount: 1 };
          const base: PlanAnim3D = { preset: a.preset, frames: a.dur !== undefined ? frame(a.dur) : f(fallbackDur), bezier: bezier(a.ease), amount: a.amount };
          return a.by === "char" ? { ...base, by: "char", staggerFrames: (a.stagger !== undefined ? sec(a.stagger) : 0.04) * fps } : base;
        };
        const placedLyrics: Record<string, LyricPlaced[]> = {};
        const leadLyrics: Record<string, number[]> = {}; // 行ごとの入りの長さ（cut で切り替える時刻に使う）
        const items: PlanItem3D[] = l.items.flatMap((it): PlanItem3D[] => {
          const ifrom = it.start !== undefined ? frame(it.start) : from;
          const ito = it.end !== undefined ? frame(it.end) : to;
          if (ifrom < from || ito > to || ifrom >= ito) throw new SpecError(`${where} layer "${l.id}" の "${it.id}": start / end がレイヤーの範囲（${from}–${to}f）に収まっていません`);
          const head = { id: it.id, from: ifrom - from, to: ito - from, opacity: it.opacity };
          switch (it.kind) {
            case "lyrics": {
              const st = textStyle(it.style, it.color);
              if (it.lrc && it.lines.length) throw new SpecError(`${where} layer "${l.id}" の "${it.id}": lines と lrc はどちらか一方にしてください`);
              let src: { t: number; text: string }[];
              if (it.lrc) {
                if (!ctx.lrc) throw new SpecError("lrc の読み込みが使えません");
                const shift = it.lrcStart ?? ctx.song?.startSec ?? 0;
                src = ctx.lrc(path(it.lrc)).map((x) => ({ t: x.t - shift, text: x.text }));
              } else {
                src = it.lines.map((ln) => ({ t: sec(ln.t), text: ln.text }));
              }
              if (src.some((x, i) => i > 0 && x.t < src[i - 1].t)) throw new SpecError(`${where} layer "${l.id}" の "${it.id}": 歌詞の時刻が昇順ではありません`);
              const isBreak = (t: string) => /^\[[^\]]*\]$/.test(t.trim()); // [間奏] など
              const lo = ifrom / fps;
              const hi = ito / fps;
              const sung = src.flatMap((x, i) => {
                if (isBreak(x.text) || x.t < lo - 1e-6 || x.t >= hi) return [];
                const next = src[i + 1];
                return [{ arrive: f(x.t) - from, end: f(Math.min(next ? next.t : hi, hi)) - from, text: x.text }];
              });
              if (!sung.length) throw new SpecError(`${where} layer "${l.id}" の "${it.id}": 範囲内に歌詞の行がありません（lrcStart と start / end を確認）`);
              if (sung.some((x, i) => i > 0 && x.arrive - sung[i - 1].arrive < 3)) throw new SpecError(`${where} layer "${l.id}" の "${it.id}": 行の間隔が 3 フレーム未満の所があります`);
              const inA = anim3(it.in ?? { preset: "fade", dur: 0.35, amount: 1 }, brand.motion.duration.base ?? 0.4);
              const outA = anim3(it.out, brand.motion.duration.base ?? 0.4);
              const fl = l.camera.follow?.item === it.id ? l.camera.follow : undefined;
              const camFov = l.camera.fov;
              const placed = placeLyrics(sung, {
                at: it.at,
                size: it.size,
                lineHeight: st.lineHeight,
                spacing: it.spacing,
                spread: it.spread,
                tilt: it.tilt,
                maxUnits: it.maxChars,
                seed: l.seed,
                fov: camFov,
                distance: fl?.distance ?? 7,
                side: fl?.side ?? 0,
                roll: fl?.roll ?? 0,
                path: fl?.path ?? "dive",
                sweep: fl?.sweep ?? 50,
                inFrames: 0, // 文字ごとの数は行で違うので下で足す
                layerFrom: ifrom - from,
                layerTo: ito - from,
              });
              placedLyrics[it.id] = placed;
              const starts = placed.map((pl) => {
                const glyphs = Array.from(pl.text).filter((c) => c.trim()).length;
                const inTotal = inA.frames + (inA.by === "char" ? Math.round((inA.staggerFrames ?? 0) * (glyphs - 1)) : 0);
                return Math.max(ifrom - from, pl.arrive - inTotal);
              });
              leadLyrics[it.id] = placed.map((pl, i) => pl.arrive - starts[i]);
              return placed.map((pl, i) => {
                let lineFrom = starts[i];
                let lineTo = pl.to;
                if (fl?.cut) {
                  // 切り替えでは、次の行へ切り替える瞬間（次の行の入りの頭）までに抜け終わる
                  if (i + 1 < placed.length) lineTo = Math.min(lineTo, starts[i + 1]);
                } else if (fl) {
                  // カメラが前の行にいる間は出さない（飛び立ってから入る）。間隔の詰め方は followKeys と同じ
                  const gap = pl.arrive - (i > 0 ? placed[i - 1].arrive : 0);
                  const travel = Math.max(1, Math.min(Math.max(1, frame(fl.travel)), Math.floor(gap * 0.6)));
                  lineFrom = Math.max(lineFrom, pl.arrive - travel);
                }
                if (lineFrom >= lineTo) throw new SpecError(`${where} layer "${l.id}" の "${it.id}": ${i + 1} 行目の表示区間が 0 以下です`);
                return {
                  id: `${it.id}-${i + 1}`,
                  from: lineFrom,
                  to: lineTo,
                  opacity: it.opacity,
                  kind: "text" as const,
                  text: pl.text,
                  family: st.family,
                  weight: st.weight,
                  tracking: st.tracking,
                  lineHeight: st.lineHeight,
                  color: st.color,
                  at: pl.at,
                  rot: pl.rot,
                  size: it.size,
                  depth: it.depth,
                  in: inA,
                  out: outA,
                  pulse: pulseOf(it.pulse, origin + from + lineFrom),
                };
              });
            }
            case "text": {
              const st = textStyle(it.style, it.color);
              return [{
                ...head,
                kind: "text",
                text: it.text,
                family: st.family,
                weight: st.weight,
                tracking: st.tracking,
                lineHeight: st.lineHeight,
                color: st.color,
                at: it.at,
                rot: it.rot,
                size: it.size,
                depth: it.depth,
                in: anim3(it.in, brand.motion.duration.base ?? 0.4),
                out: anim3(it.out, brand.motion.duration.base ?? 0.4),
                pulse: pulseOf(it.pulse, origin + ifrom),
              }];
            }
            case "points":
              return [{ ...head, kind: "points", count: it.count, box: it.box, at: it.at, size: it.size, color: color(it.color, "#ffffff"), driftPerFrame: it.drift.map((v) => v / fps) as V3 }];
            case "grid":
              return [{ ...head, kind: "grid", at: it.at, rot: it.rot, size: it.size, step: it.step, color: color(it.color, "#ffffff"), driftPerFrame: it.drift / fps }];
            case "rain":
              return [{ ...head, kind: "rain", count: it.count, box: it.box, at: it.at, length: it.length, fallPerFrame: it.speed / fps, slant: it.slant, color: color(it.color, "#ffffff") }];
          }
        });
        if (new Set(items.map((i) => i.id)).size !== items.length) throw new SpecError(`${where} layer "${l.id}": items の id が重複しています`);
        const cam = l.camera;
        // fov は 16:9 での縦の画角。それより縦長の出力では横の見える幅を保つ（同じ構図が縦長でも収まる）
        const aspect = (output.width * box.w) / (output.height * box.h);
        const vfov = (deg: number) => (aspect >= 16 / 9 ? deg : (2 * Math.atan((Math.tan((deg * Math.PI) / 360) * (16 / 9)) / aspect) * 180) / Math.PI);
        let followShake: { frame: number; frames: number; amp: number; freq: number }[] = [];
        let keySource = cam.keys;
        if (cam.follow) {
          const fl = cam.follow;
          if (cam.keys.length) throw new SpecError(`${where} layer "${l.id}": camera.follow と camera.keys は一緒に使えません`);
          const placed = placedLyrics[fl.item];
          if (!placed) throw new SpecError(`${where} layer "${l.id}": camera.follow.item "${fl.item}" は kind: "lyrics" の items にありません`);
          const fk = followKeys(placed, { travel: Math.max(1, frame(fl.travel)), drift: fl.drift, approach: fl.approach, ease: fl.ease, length: to - from, cut: fl.cut, lead: leadLyrics[fl.item] });
          // 生成したキーは秒に戻して、手書きのキーと同じ経路で処理する
          keySource = fk.map((k) => ({ t: (k.frame + from) / fps, pos: k.pos, look: k.look, roll: k.roll, fov: undefined, ease: k.ease, cut: k.cut ?? false }));
          if (fl.shake > 0) followShake = placed.map((pl) => ({ frame: pl.arrive, frames: f(0.35), amp: fl.shake, freq: 18 }));
        }
        const keys: PlanCamKey[] = (keySource.length ? keySource : [{ t: 0 as Time, pos: [0, 0, 10] as V3, look: [0, 0, 0] as V3, roll: 0, fov: undefined, ease: undefined, cut: false }]).map((k) => ({
          frame: cam.follow ? Math.round(sec(k.t) * fps) - from : frame(k.t) - from,
          pos: k.pos,
          look: k.look,
          roll: k.roll,
          fov: vfov(k.fov ?? cam.fov),
          bezier: bezier(k.ease),
          cut: k.cut,
        }));
        // 同じ時刻に並べてよいのは切り替え（cut）だけ（「そこまで動いて、切り替える」を書ける）
        if (keys.some((k, i) => i > 0 && (k.frame < keys[i - 1].frame || (k.frame === keys[i - 1].frame && !k.cut)))) throw new SpecError(`${where} layer "${l.id}": camera.keys の時刻が昇順ではありません`);
        return {
          ...common,
          type: "scene3d",
          keys,
          shake: [...cam.shake.map((sh) => ({ frame: frame(sh.t) - from, frames: Math.max(1, frame(sh.dur)), amp: sh.amp, freq: sh.freq })), ...followShake].sort((a, b) => a.frame - b.frame),
          camPulse: cam.pulse ? { ...beatGrid(cam.pulse, origin + from, "camera.pulse"), push: cam.pulse.push, decay: cam.pulse.decay } : null,
          items,
          seed: l.seed,
          fade: l.fade ?? null,
          pxW: Math.round(output.width * box.w),
          pxH: Math.round(output.height * box.h),
          fps,
        };
      }
      case "screen": {
        const abs = path(l.src);
        if (!ctx.imageSize) throw new SpecError("screen レイヤーには画像寸法の取得が必要です");
        const img = ctx.imageSize(abs);
        const regions = ctx.regions?.(abs) ?? {};
        const pxW = Math.round(output.width * box.w);
        const pxH = Math.round(output.height * box.h);
        const aspect = pxW / pxH;
        const regionOf = (fc: Focus): { box: NBox; margin: number } => {
          if (typeof fc === "string") {
            const r = regions[fc];
            if (!r) throw new SpecError(`${where} layer "${l.id}": 注目領域 "${fc}" がありません（${Object.keys(regions).join(", ") || "regions.json なし"}）`);
            return { box: r, margin: 0.35 };
          }
          if ("region" in fc) return { box: regionOf(fc.region).box, margin: fc.margin };
          return { box: fc, margin: 0 };
        };
        const full = { x: 0, y: 0, w: 1, h: 1 };
        const cams = l.camera.length ? l.camera : [{ t: 0, focus: full as Focus, ease: undefined }];
        const camera = cams.map((k) => {
          const r = regionOf(k.focus);
          return { frame: frame(k.t), box: fitCamera(r.box, r.margin, img, aspect), bezier: bezier(k.ease) };
        });
        const cursor = l.cursor.map((k) => {
          const r = regionOf(k.at).box;
          return { frame: frame(k.t), x: r.x + r.w / 2, y: r.y + r.h / 2, click: k.click, bezier: bezier(k.ease) };
        });
        const callouts = l.callouts.map((c) => ({
          from: c.start !== undefined ? frame(c.start) : 0,
          to: c.end !== undefined ? frame(c.end) : to - from,
          box: regionOf(c.region).box,
          label: c.label,
          color: color(c.color, accent),
        }));
        return {
          ...common,
          type: "screen",
          asset: addAsset(abs),
          imgW: img[0],
          imgH: img[1],
          camera,
          cursor,
          callouts,
          background: color(l.background, "#000000"),
          accent,
          pxW,
          pxH,
          cursorPx: Math.round(minSide * 0.045),
          label: callouts.some((c) => c.label) ? textStyle(brand.type.label ? "label" : Object.keys(brand.type)[0], undefined) : null,
        };
      }
    }
  };

  // ---- シーン ------------------------------------------------------------
  const voIntervals: [number, number, number][] = [];
  const sceneTracks: { t: AudioTrack; offset: number; scene: string }[] = [];
  const audio: PlanAudio[] = [];
  const captionLines: { from: number; to: number; text: string }[] = [];
  const scenes: PlanScene[] = [];
  let cursor = 0;
  spec.scenes.forEach((sc, i) => {
    let voLen: number | null = null;
    let isProvisional = false;
    if (sc.vo) {
      const abs = sc.vo.src ? path(sc.vo.src) : null;
      voLen = abs ? (ctx.mediaDuration?.(abs) ?? null) : null;
      if (voLen === null) {
        voLen = speechUnits(sc.vo.text) / brand.speechRate;
        isProvisional = true;
        provisional.push(`scene "${sc.id}": ナレーション${sc.vo.src ? `（${sc.vo.src} が無い）` : "未収録"} → 文字数から ${voLen.toFixed(1)}s と仮定`);
      }
    }
    let len: number;
    if (sc.duration !== undefined) len = frame(sc.duration);
    else if (sc.vo && voLen !== null) len = f(sc.vo.lead + voLen + sc.vo.tail);
    else throw new SpecError(`scene "${sc.id}": duration も vo もありません`);
    if (sc.minDuration) len = Math.max(len, f(sc.minDuration));

    const tr = sc.transition ?? brand.sceneTransition ?? { preset: "cut" as const, dur: 0 };
    const trFrames = i === 0 || tr.preset === "cut" ? 0 : f(tr.dur);
    const from = Math.max(0, cursor - trFrames);
    const to = from + len;
    cursor = to;

    if (sc.vo && voLen !== null) {
      const vFrom = from + f(sc.vo.lead);
      const vTo = Math.min(to, vFrom + f(voLen));
      voIntervals.push([vFrom, vTo, brand.audio.duckTo]);
      captionLines.push(...splitCaption(sc.vo.text, vFrom, vTo));
      if (!isProvisional && sc.vo.src) {
        audio.push({ id: `vo-${sc.id}`, asset: addAsset(path(sc.vo.src)), from: vFrom, to: vTo, trimStartFrames: 0, volume: sc.vo.volume, fadeInFrames: 0, fadeOutFrames: 0, duck: null });
      }
    }
    if (sc.bgm !== undefined) voIntervals.push([from, to, sc.bgm]);
    for (const t of sc.audio) sceneTracks.push({ t, offset: from, scene: sc.id });
    scenes.push({
      id: sc.id,
      from,
      to,
      in: tr.preset === "cut" || i === 0 ? anim(undefined, undefined) : anim({ preset: tr.preset, dur: tr.dur, ease: tr.ease }, undefined),
      background: sc.background ? color(sc.background, "#000000") : null,
      layers: sc.layers.map((l) => compileLayer(l, len, `scene "${sc.id}"`, from)),
      provisional: isProvisional,
    });
  });

  const scenesEnd = cursor;
  let durationInFrames: number;
  if (spec.timing.duration !== undefined) {
    durationInFrames = frame(spec.timing.duration);
    if (scenesEnd > durationInFrames) throw new SpecError(`シーンの合計（${scenesEnd}f）が timing.duration（${durationInFrames}f）を超えています`);
  } else if (scenes.length) durationInFrames = scenesEnd;
  else throw new SpecError("timing.duration か scenes が必要です");
  if (durationInFrames <= 0) throw new SpecError("尺が 0 です");

  const layers = spec.layers.map((l) => compileLayer(l, durationInFrames, "全体"));
  if (!layers.length && !scenes.length) throw new SpecError("layers か scenes のどちらかが必要です");

  // ---- 音声 --------------------------------------------------------------
  const duck = { intervals: voIntervals, rampFrames: f(brand.audio.duckRamp) };
  const tracks: AudioTrack[] = Array.isArray(spec.audio)
    ? spec.audio
    : spec.audio
      ? [{ id: "audio", src: spec.audio.src, at: 0, trimStart: spec.audio.start, volume: spec.audio.volume, fadeIn: 0, fadeOut: 0, duck: false }]
      : [];
  const allTracks = [...tracks.map((t) => ({ t, offset: 0, scene: null as string | null })), ...sceneTracks];
  for (const { t, offset, scene } of allTracks) {
    const parentEnd = scene ? scenes.find((x) => x.id === scene)!.to : durationInFrames;
    const from = offset + frame(t.at);
    const to = t.end !== undefined ? offset + frame(t.end) : parentEnd;
    if (from >= to) throw new SpecError(`audio "${t.id}": at が end 以降です`);
    if (to > parentEnd) throw new SpecError(`${scene ? `scene "${scene}" の ` : ""}audio "${t.id}": end が尺を超えています`);
    audio.push({
      id: scene ? `${scene}-${t.id}` : t.id,
      asset: addAsset(path(t.src)),
      from,
      to: Math.min(to, durationInFrames),
      trimStartFrames: f(t.trimStart),
      volume: t.volume,
      fadeInFrames: f(t.fadeIn),
      fadeOutFrames: f(t.fadeOut),
      duck: t.duck && voIntervals.length ? duck : null,
    });
  }
  if (ctx.song && !Array.isArray(spec.audio) && !spec.audio) {
    audio.push({
      id: "song",
      asset: addAsset(ctx.song.audio),
      from: 0,
      to: durationInFrames,
      trimStartFrames: f(ctx.song.startSec),
      volume: 1,
      fadeInFrames: 0,
      fadeOutFrames: 0,
      duck: voIntervals.length ? duck : null,
    });
  }

  const captions =
    spec.captions && captionLines.length
      ? {
          lines: captionLines,
          style: textStyle(spec.captions.style, spec.captions.color),
          box: spec.captions.box,
          align: spec.captions.align,
          valign: spec.captions.valign,
          in: anim({ preset: "fade", dur: brand.motion.duration.fast ?? 0.2 }, undefined),
          out: anim({ preset: "fade", dur: brand.motion.duration.fast ?? 0.2 }, undefined),
          backdrop: spec.captions.backdrop ? color(spec.captions.backdrop, "#000000") : null,
        }
      : null;

  const fonts = brand.fonts
    .filter((ft) => usedFonts.has(ft))
    .map((ft) => ({
      family: ft.family,
      weight: Array.isArray(ft.weight) ? `${ft.weight[0]} ${ft.weight[1]}` : String(ft.weight),
      asset: addAsset(ctx.resolvePath(ctx.brandDir, ft.file)),
    }));

  return {
    specId: spec.id,
    variant: variant?.id ?? null,
    output,
    fps,
    durationInFrames,
    safeArea: brand.safeArea,
    audio,
    fonts,
    layers,
    scenes,
    captions,
    assets,
    plates,
    jizura,
    provisional,
    qc: { targetLufs: brand.audio.targetLufs, maxTruePeak: brand.audio.maxTruePeak, hasAudio: audio.length > 0 },
  };
}

/** 読み上げ量の目安。かな・漢字は1、英字は1文字0.4（英単語は1文字ずつ読まないため）、記号・空白は0 */
export function speechUnits(text: string) {
  let n = 0;
  for (const ch of text) {
    if (/[A-Za-z0-9]/.test(ch)) n += 0.4;
    else if (/[\p{L}\p{N}]/u.test(ch)) n += 1;
  }
  return n;
}

function covers(w: number | [number, number], target: number) {
  return Array.isArray(w) ? target >= w[0] && target <= w[1] : w === target;
}

function extOf(p: string) {
  const m = /\.[A-Za-z0-9]+$/.exec(p);
  return m ? m[0].toLowerCase() : "";
}

/** 32bit FNV-1a（決定論的な短い名前付け用。暗号用途ではない） */
export function fnv1a(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
