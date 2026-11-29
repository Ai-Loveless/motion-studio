// 入り・抜け・拍の脈動の計算（純関数）。フレームだけから決まり、乱数も時計も使わない。
// React には依存しない（テストから直接呼べる）。
import type { CSSProperties } from "react";
import type { Bezier, PlanAnim, PlanPulse } from "../spec/plan";

/** 文字の行・1文字の単位でしか表せない型（枠全体には掛けられない）。 */
export const TEXT_ONLY_PRESETS = ["track", "mask-up", "mask-down"] as const;

/** cubic-bezier(x1, y1, x2, y2) の y(x)。Remotion の Easing.bezier と同じ結果になる（単調な x を二分法で解く）。 */
export function bezierAt(b: Bezier, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const [x1, y1, x2, y2] = b;
  if (x1 === y1 && x2 === y2) return x; // 直線は誤差なしで返す
  const c = (t: number, p1: number, p2: number) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (c(mid, x1, x2) < x) lo = mid;
    else hi = mid;
  }
  return c((lo + hi) / 2, y1, y2);
}

/** 行き過ぎて戻る（back-out）。0→1 の途中で 1 を約 10% 超える。 */
export function backOut(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = Math.min(1, Math.max(0, t)) - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

/** 明滅の並び（進行度 0..1 を 10 段に割る）。最後は必ず点灯で終わる。 */
const FLICKER = [0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
export function flickerAt(t: number): number {
  if (t >= 1) return 1;
  if (t < 0) return 0;
  return FLICKER[Math.min(FLICKER.length - 1, Math.floor(t * FLICKER.length))];
}

/**
 * 入り（dir="in"）・抜け（dir="out"）の進行度。1 = 完全に見えている。
 * delay は入りなら遅らせるフレーム数、抜けなら早めるフレーム数（文字送り用）。
 */
export function progress(frame: number, length: number, a: PlanAnim, dir: "in" | "out", delay = 0): number {
  if (a.preset === "none" || a.frames <= 0) return 1;
  const t = dir === "in" ? (frame - delay) / a.frames : (length - frame - delay) / a.frames;
  return Math.min(1, Math.max(0, t));
}

/**
 * 進行度 t（0..1、線形）を CSS に変換する。
 * unit="box" は枠全体（移動量は枠に対する %）、unit="glyph" は行・1文字（移動量は em）。
 */
export function presetStyle(a: PlanAnim, t: number, unit: "box" | "glyph"): CSSProperties {
  if (a.preset === "none" || t >= 1) return {};
  const p = bezierAt(a.bezier, t);
  const q = 1 - p;
  const dy = unit === "box" ? `${q * 6}%` : `${q * 0.5}em`;
  const dx = unit === "box" ? `${q * 8}%` : `${q * 0.6}em`;
  switch (a.preset) {
    case "fade":
    case "track": // 字間は TextBlock 側で足す。ここでは不透明度だけ
      return { opacity: p };
    case "rise":
      return { opacity: p, transform: `translateY(${dy})` };
    case "drop":
      return { opacity: p, transform: `translateY(-${dy})` };
    case "slide-left":
      return { opacity: p, transform: `translateX(${dx})` };
    case "slide-right":
      return { opacity: p, transform: `translateX(-${dx})` };
    case "scale":
      return { opacity: p, transform: `scale(${unit === "box" ? 0.92 + 0.08 * p : 0.6 + 0.4 * p})` };
    case "pop": {
      // 行き過ぎて戻る動きは曲線そのものが形なので、brand のイージングは使わない
      const s = backOut(t);
      return { opacity: Math.min(1, t * 3), transform: `scale(${unit === "box" ? 0.8 + 0.2 * s : 0.4 + 0.6 * s})` };
    }
    case "blur":
      return { opacity: p, filter: `blur(${unit === "box" ? `${q * 12}px` : `${q * 0.2}em`})` };
    case "wipe-left":
      return { clipPath: `inset(0 ${q * 100}% 0 0)` };
    case "wipe-right":
      return { clipPath: `inset(0 0 0 ${q * 100}%)` };
    case "flicker":
      return { opacity: flickerAt(t) };
    case "mask-up": // 行の枠で切り抜く（切り抜きは TextBlock 側）
      return { transform: `translateY(${q * 110}%)` };
    case "mask-down":
      return { transform: `translateY(-${q * 110}%)` };
  }
}

/** 字間に足す量（em）。track 以外は 0。 */
export function trackExtra(a: PlanAnim, t: number): number {
  if (a.preset !== "track" || t >= 1) return 0;
  return (1 - bezierAt(a.bezier, t)) * 0.5;
}

/** 入り・抜けをまとめて CSS にする（枠全体）。 */
export function animStyle(frame: number, length: number, a: PlanAnim, dir: "in" | "out"): CSSProperties {
  return presetStyle(a, progress(frame, length, a, dir), "box");
}

export const merge = (a: CSSProperties, b: CSSProperties): CSSProperties => ({
  ...a,
  ...b,
  opacity: (a.opacity === undefined ? 1 : Number(a.opacity)) * (b.opacity === undefined ? 1 : Number(b.opacity)),
  transform: [a.transform, b.transform].filter(Boolean).join(" ") || undefined,
  filter: [a.filter, b.filter].filter(Boolean).join(" ") || undefined,
});

/** この入り・抜けを、枠ではなく文字の側で描くか。 */
export const isTextLevel = (a: PlanAnim) =>
  a.preset !== "none" && a.frames > 0 && (a.by === "char" || (TEXT_ONLY_PRESETS as readonly string[]).includes(a.preset));

/**
 * 拍の脈動の強さ（拍の瞬間に 1、decay の間に 0 へ）。frame はレイヤー先頭基準。
 * 最初の拍より前は 0。
 */
export function pulseEnv(pulse: PlanPulse, frame: number): number {
  const since = frame - pulse.firstFrame;
  if (since < 0 || pulse.periodFrames <= 0) return 0;
  const phase = (since % pulse.periodFrames) / pulse.periodFrames;
  if (phase >= pulse.decay) return 0;
  const u = 1 - phase / pulse.decay;
  return u * u;
}

export function pulseStyle(pulse: PlanPulse | null, frame: number): CSSProperties {
  if (!pulse) return {};
  const e = pulseEnv(pulse, frame);
  if (e === 0) return {};
  return {
    ...(pulse.scale ? { transform: `scale(${1 + pulse.scale * e})` } : {}),
    ...(pulse.opacity ? { opacity: 1 - pulse.opacity * e } : {}),
  };
}
