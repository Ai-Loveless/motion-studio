// scene3d の歌詞（kind: "lyrics"）を、行ごとの文字（位置・向き・表示区間）とカメラのキーに展開する。純関数。
// 決めるのはここと plan.ts。描画側は展開された text と camera.keys を描くだけ。
import { rng } from "../remotion/motion3d";

type V3 = [number, number, number];

/** 文字の種類（折り返し位置の判定に使う）。 */
export function scriptOf(ch: string): "hira" | "kata" | "kanji" | "latin" | "space" | "open" | "close" | "punct" {
  if (/\s/.test(ch)) return "space";
  if (/[ぁ-ゟ]/.test(ch)) return "hira";
  if (/[゠-ヿｦ-ﾟ]/.test(ch)) return "kata";
  if (/[㐀-鿿々〆]/.test(ch)) return "kanji";
  if (/[A-Za-z0-9'’]/.test(ch)) return "latin";
  if (/[（(「『【〈《［\[]/.test(ch)) return "open";
  if (/[）)」』】〉》］\]、。，．,.!?！？…ー〜]/.test(ch)) return "close";
  return "punct";
}

/** 1文字の幅の目安（em）。和文 1、英数字は約半分。 */
export const unitsOf = (ch: string) => {
  const s = scriptOf(ch);
  if (s === "latin") return /[A-Z0-9]/.test(ch) ? 0.68 : 0.55; // 太字の大文字・数字は広い
  return s === "space" ? 0.3 : 1;
};

/**
 * 1行が maxUnits（em）を超えたら、なるべく均等な長さの複数行に折り返す。
 * 折る位置の優先: 句読点の後 > 空白 > 文字の種類が変わる所（ひらがな→漢字など） > 同じ種類の和文の間。
 * 英単語の途中、閉じ括弧・句読点の前、開き括弧の後では折らない。明示の改行があればそのまま。
 */
export function wrapLyric(text: string, maxUnits: number): string {
  if (text.includes("\n")) return text;
  const chars = Array.from(text.trim());
  const units = chars.map(unitsOf);
  const total = units.reduce((a, b) => a + b, 0);
  if (total <= maxUnits || chars.length < 2) return text.trim();
  const n = Math.ceil(total / maxUnits);
  // cum[i] = i 文字目の前までの幅
  const cum = [0];
  for (const u of units) cum.push(cum[cum.length - 1] + u);
  const penalty: (number | null)[] = chars.map((_, i) => {
    if (i === 0) return null;
    const a = scriptOf(chars[i - 1]);
    const b = scriptOf(chars[i]);
    if (a === "latin" && b === "latin") return null;
    if (b === "close" || a === "open") return null;
    if (a === "close" && chars[i - 1] !== "ー") return -1.5;
    if (a === "space" || b === "space") return -0.5;
    if (a === b) return 2.5; // 同じ種類の和文の間（最後の手段）
    // ひらがなの後に漢字・カタカナ・英字が来る所は語の切れ目になりやすい（「されたの|君」）
    if (a === "hira" && b !== "hira") return 0;
    if (a === "latin" || b === "latin") return 0;
    // 漢字・カタカナの後のひらがなは送り仮名・活用のことが多い（「デフォルメ|された」は避ける）
    if (b === "hira") return 1.5;
    return 0.5; // 漢字とカタカナの境目など
  });
  const breaks: number[] = [];
  for (let k = 1; k < n; k++) {
    const target = (total * k) / n;
    let best = -1;
    let bestScore = Infinity;
    for (let i = (breaks[breaks.length - 1] ?? 0) + 1; i < chars.length; i++) {
      const p = penalty[i];
      if (p === null) continue;
      const score = Math.abs(cum[i] - target) + p;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0) break;
    breaks.push(best);
  }
  const lines: string[] = [];
  let prev = 0;
  for (const b of [...breaks, chars.length]) {
    lines.push(chars.slice(prev, b).join("").trim());
    prev = b;
  }
  return lines.filter(Boolean).join("\n");
}

/** 折り返した行のうち一番長い行の幅（em）と行数。 */
export function measure(text: string) {
  const rows = text.split("\n");
  return { width: Math.max(...rows.map((r) => Array.from(r).reduce((a, c) => a + unitsOf(c), 0))), rows: rows.length };
}

export type LyricInput = { arrive: number; end: number; text: string }; // フレーム（レイヤー先頭基準）。arrive = 歌い出し
export type LyricParams = {
  at: V3;
  size: number;
  lineHeight: number;
  spacing: number;
  spread: [number, number];
  tilt: number;
  maxUnits: number;
  seed: number;
  /** 16:9 での縦の画角（度）。行の幅からカメラの距離を決めるのに使う */
  fov: number;
  distance: number; // カメラと行の最短距離
  side: number; // カメラを行の正面から横へずらす量（行ごとに左右交互）
  roll: number; // カメラの傾き（行ごとに左右交互、度）
  /** 並べ方。dive: 奥へ、fall: 下へ、orbit: 奥へ並べてカメラが回り込む（既定 dive） */
  path?: "dive" | "fall" | "orbit";
  sweep?: number; // orbit で回り込む角度（度）
  inFrames: number; // 入りの長さ（1文字ずつなら最後の文字まで）。歌い出しで入り終わるよう、その分だけ早く出す
  layerFrom: number; // 歌詞の物の範囲（レイヤー先頭基準）
  layerTo: number;
};
export type LyricPlaced = {
  text: string;
  at: V3;
  rot: V3;
  from: number;
  to: number;
  arrive: number;
  /** カメラの位置（この行を見るとき） */
  eye: V3;
  roll: number;
  /** 止まっている間にカメラが進む向き（長さ 1） */
  dir: V3;
  /** orbit のとき、行の周りを a0 → a1 度回る（半径は eye までの距離、高さは eye と同じ） */
  orbit?: { a0: number; a1: number; radius: number };
};

/** 行を並べる。dive / orbit は i 行目を i-1 行目より奥へ、fall は下へ。左右・上下は seed で散らす。 */
export function placeLyrics(lines: LyricInput[], p: LyricParams): LyricPlaced[] {
  const r = rng(p.seed * 7349 + 17);
  const path = p.path ?? "dive";
  const tanV = Math.tan((p.fov * Math.PI) / 360);
  const halfH = tanV * (16 / 9); // 16:9 での横の半画角の tan
  let z = p.at[2];
  let y = p.at[1];
  let prevDrop = 0;
  return lines.map((ln, i) => {
    const text = wrapLyric(ln.text, p.maxUnits);
    const m = measure(text);
    const sign = i % 2 === 0 ? 1 : -1;
    // 行が画面の横幅に収まる距離（回した分だけ見かけの幅は縮む）。縦は行数で決まる
    // 手前に回った端はカメラに近づくぶん大きく映るので、その奥行き（幅の半分 × sin）を足す
    const turn = path === "orbit" ? (p.sweep ?? 50) / 2 : p.tilt;
    const tilt = (turn * Math.PI) / 180;
    const full = m.width * p.size;
    const w = full * Math.cos(tilt);
    const h = m.rows * p.size * p.lineHeight;
    const fit = Math.max((w / 2) * 1.2 / halfH + (full / 2) * Math.sin(tilt), (h / 2) * 1.4 / tanV);
    const dist = Math.max(p.distance, fit);
    let at: V3;
    if (path === "fall") {
      // 下へ並べる。止まっている間に次の行が画面に入らないよう、見える高さより離す
      const drop = Math.max(p.spacing, dist * tanV * 2.4 + h);
      if (i > 0) y -= Math.max(drop, prevDrop);
      prevDrop = drop;
      at = [p.at[0] + (r() * 2 - 1) * p.spread[0], y, p.at[2] + (r() * 2 - 1) * p.spread[1]];
    } else {
      if (i > 0) z -= Math.max(p.spacing, dist + 3);
      at = [p.at[0] + (r() * 2 - 1) * p.spread[0], p.at[1] + (r() * 2 - 1) * p.spread[1], z];
    }
    const next = lines[i + 1];
    const base = {
      text,
      at,
      from: Math.max(p.layerFrom, ln.arrive - p.inFrames),
      // カメラが次の行に着くまで残す（抜けはその直前に終わる）。最後の行は歌い終わりまで
      to: Math.min(p.layerTo, next ? next.arrive : ln.end),
      arrive: ln.arrive,
      roll: sign * p.roll,
    };
    if (path === "orbit") {
      // 文字は正面を向け、カメラが -sweep/2 から +sweep/2 まで回る（向きは行ごとに交互）
      const half = (p.sweep ?? 50) / 2;
      const a0 = -sign * half;
      const a1 = sign * half;
      const rad = (a0 * Math.PI) / 180;
      return { ...base, rot: [0, 0, 0] as V3, eye: [at[0] + Math.sin(rad) * dist, at[1], at[2] + Math.cos(rad) * dist] as V3, dir: [0, 0, -1] as V3, orbit: { a0, a1, radius: dist } };
    }
    return {
      ...base,
      rot: [0, -sign * p.tilt, 0] as V3,
      eye: [at[0] + sign * p.side, at[1], at[2] + dist] as V3,
      dir: (path === "fall" ? [0, -1, 0] : [0, 0, -1]) as V3,
    };
  });
}

/** orbit の行の周り、角度 a（度）のカメラ位置 */
export function orbitPos(pl: LyricPlaced, a: number): V3 {
  const o = pl.orbit!;
  const rad = (a * Math.PI) / 180;
  return [pl.at[0] + Math.sin(rad) * o.radius, pl.eye[1], pl.at[2] + Math.cos(rad) * o.radius];
}

export type FollowKey = { frame: number; pos: V3; look: V3; roll: number; ease: string | undefined; cut?: boolean };

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/**
 * カメラが行を追うキー。各行の歌い出し（arrive）に着き、次の行の travel 前まで少しずつ進み（orbit は回り込み）、
 * そこから次の行へ飛ぶ。最初は1行目の手前（approach だけ戻った所）から近づく。
 * cut: 飛ばずに切り替える。切り替える時刻は arrive - lead[i]（入りの頭）。
 */
export function followKeys(
  placed: LyricPlaced[],
  o: { travel: number; drift: number; approach: number; ease?: string; length: number; cut?: boolean; lead?: number[] },
): FollowKey[] {
  const keys: FollowKey[] = [];
  const push = (k: FollowKey) => {
    const last = keys[keys.length - 1];
    // 間が詰まりすぎた区間は飛ばす（前のキーが優先）。同じ時刻は切り替えだけ
    if (last && (k.frame < last.frame || (k.frame === last.frame && !k.cut))) return;
    keys.push(k);
  };
  /** 行に止まっている間のキー（出発の時刻 depart まで）。orbit は途中に1つ足して弧に近づける */
  const hold = (pl: LyricPlaced, since: number, depart: number) => {
    if (pl.orbit) {
      const mid = Math.round((since + depart) / 2);
      if (mid > since && mid < depart) push({ frame: mid, pos: orbitPos(pl, (pl.orbit.a0 + pl.orbit.a1) / 2), look: pl.at, roll: pl.roll, ease: "linear" });
      push({ frame: depart, pos: orbitPos(pl, pl.orbit.a1), look: pl.at, roll: pl.roll, ease: "linear" });
    } else {
      push({ frame: depart, pos: add(pl.eye, pl.dir, o.drift), look: pl.at, roll: pl.roll, ease: "linear" });
    }
  };
  const first = placed[0];
  const start = add(first.eye, first.dir, -o.approach);
  push({ frame: 0, pos: start, look: first.at, roll: 0, ease: undefined });
  let prevArrive = 0;
  placed.forEach((pl, i) => {
    const arrive = pl.arrive - (o.cut ? (o.lead?.[i] ?? 0) : 0);
    const gap = arrive - prevArrive;
    const travel = o.cut ? 0 : Math.max(1, Math.min(o.travel, Math.floor(gap * 0.6)));
    const depart = arrive - travel;
    const prev = placed[i - 1];
    if (prev) hold(prev, prevArrive, depart);
    else push({ frame: depart, pos: add(start, first.dir, o.approach * 0.5), look: first.at, roll: 0, ease: "linear" });
    push({ frame: arrive, pos: pl.eye, look: pl.at, roll: pl.roll, ease: o.cut ? undefined : o.ease, cut: o.cut || undefined });
    prevArrive = arrive;
  });
  hold(placed[placed.length - 1], prevArrive, o.length);
  return keys;
}
