// scene3d の計算（純関数）。カメラの位置、物の動き、乱数。フレームと seed だけから決まる。
// three.js にも React にも依存しない（テストから直接呼べる）。
import type { PlanAnim3D, PlanCamKey, PlanScene3D, V3 } from "../spec/plan";
import { bezierAt } from "./motion";

/** 決定論的な乱数（mulberry32）。同じ seed なら同じ列。 */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export type CameraState = { pos: V3; look: V3; roll: number; fov: number };

/** キーの間を補間したカメラ（揺れ・拍の押し込みは含まない）。 */
export function cameraPath(keys: PlanCamKey[], frame: number): CameraState {
  const pick = (k: PlanCamKey): CameraState => ({ pos: k.pos, look: k.look, roll: k.roll, fov: k.fov });
  if (frame <= keys[0].frame) return pick(keys[0]);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (frame >= b.frame) continue;
    if (b.cut) return pick(a); // 次のキーは切り替え。それまで手前のキーで止まる
    const p = bezierAt(b.bezier, (frame - a.frame) / (b.frame - a.frame));
    return { pos: lerp3(a.pos, b.pos, p), look: lerp3(a.look, b.look, p), roll: lerp(a.roll, b.roll, p), fov: lerp(a.fov, b.fov, p) };
  }
  return pick(keys[keys.length - 1]);
}

/** 拍の強さ（拍の瞬間に 1、decay の間に 0 へ）。 */
export function beatEnv(g: { firstFrame: number; periodFrames: number; decay: number }, frame: number): number {
  const since = frame - g.firstFrame;
  if (since < 0 || g.periodFrames <= 0) return 0;
  const phase = (since % g.periodFrames) / g.periodFrames;
  if (phase >= g.decay) return 0;
  const u = 1 - phase / g.decay;
  return u * u;
}

/** 揺れと拍の押し込みまで含めたカメラ。 */
export function cameraAt(scene: Pick<PlanScene3D, "keys" | "shake" | "camPulse" | "seed" | "fps">, frame: number): CameraState {
  const c = cameraPath(scene.keys, frame);
  let pos: V3 = [...c.pos];
  let look: V3 = [...c.look];
  let roll = c.roll;
  if (scene.camPulse) {
    const e = beatEnv(scene.camPulse, frame) * scene.camPulse.push;
    if (e !== 0) {
      const d: V3 = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]];
      const len = Math.hypot(...d) || 1;
      pos = [pos[0] + (d[0] / len) * e, pos[1] + (d[1] / len) * e, pos[2] + (d[2] / len) * e];
    }
  }
  scene.shake.forEach((sh, i) => {
    const since = frame - sh.frame;
    if (since < 0 || since >= sh.frames) return;
    const r = rng(scene.seed * 7919 + i * 104729 + 1);
    const [p1, p2, p3] = [r() * Math.PI * 2, r() * Math.PI * 2, r() * Math.PI * 2];
    const u = 1 - since / sh.frames;
    const k = sh.amp * u * u;
    const w = (since / scene.fps) * sh.freq * Math.PI * 2;
    const dx = Math.sin(w + p1) * k;
    const dy = Math.sin(w * 1.31 + p2) * k;
    pos = [pos[0] + dx, pos[1] + dy, pos[2]];
    look = [look[0] + dx, look[1] + dy, look[2]];
    roll += Math.sin(w * 0.83 + p3) * k * 4; // amp 0.3 で最大 1.2 度ほど
  });
  return { pos, look, roll, fov: c.fov };
}

/** 物（または1文字）の、止まった状態からのずれ。 */
export type ItemState = {
  offset: V3; // ワールド単位（物の向きに沿う）
  rotY: number; // 度
  scale: number;
  opacity: number;
  shatter: number; // 0 = 組み上がっている、1 = 砕け切っている
};
export const REST: ItemState = { offset: [0, 0, 0], rotY: 0, scale: 1, opacity: 1, shatter: 0 };

/**
 * 入り（dir="in"）・抜け（dir="out"）1つ分の状態。t は線形の進行度（1 = 止まっている）。
 * fly は入りが奥から、抜けがカメラ側へ。ほかは抜けが入りの逆再生。
 */
export function animState(a: PlanAnim3D, t: number, dir: "in" | "out"): ItemState {
  if (a.preset === "none" || t >= 1) return REST;
  const x = Math.max(0, t);
  const p = bezierAt(a.bezier, x);
  const q = 1 - p;
  const m = a.amount;
  switch (a.preset) {
    case "fade":
      return { ...REST, opacity: p };
    case "fly":
      return dir === "in"
        ? { ...REST, offset: [0, 0, -40 * m * q], opacity: Math.min(1, x * 4) }
        : { ...REST, offset: [0, 0, 30 * m * q], opacity: Math.min(1, x * 6) };
    case "slam": {
      // 加速しながら来て、ぴたりと止まる（イージングは使わない。止まった瞬間に camera.shake を合わせる）
      const far = 1 - x * x * x;
      return { ...REST, offset: [0, 0, 8 * m * far], opacity: Math.min(1, x * 5) };
    }
    case "drop":
      return { ...REST, offset: [0, 12 * m * (1 - x * x), 0], opacity: Math.min(1, x * 4) };
    case "spin":
      return { ...REST, rotY: -110 * m * q, scale: 0.6 + 0.4 * p, opacity: p };
    case "shatter":
      return { ...REST, shatter: q * m, opacity: Math.min(1, p * 2.5) };
  }
}

/** 入りと抜けを合わせる（ずれは足し、倍率と不透明度は掛ける）。 */
export function combine(a: ItemState, b: ItemState): ItemState {
  return {
    offset: [a.offset[0] + b.offset[0], a.offset[1] + b.offset[1], a.offset[2] + b.offset[2]],
    rotY: a.rotY + b.rotY,
    scale: a.scale * b.scale,
    opacity: a.opacity * b.opacity,
    shatter: Math.min(1.5, a.shatter + b.shatter),
  };
}

/**
 * 文字 index（全 total 文字中）の状態。frame は物の先頭基準、length は物の長さ。
 * 1文字ずつのとき、入りも抜けも先頭の文字から動く。
 */
export function glyphState(inA: PlanAnim3D, outA: PlanAnim3D, frame: number, length: number, index: number, total: number): ItemState {
  const tIn = inA.frames > 0 ? (frame - (inA.by === "char" ? index * (inA.staggerFrames ?? 0) : 0)) / inA.frames : 1;
  const tOut = outA.frames > 0 ? (length - frame - (outA.by === "char" ? (total - 1 - index) * (outA.staggerFrames ?? 0) : 0)) / outA.frames : 1;
  return combine(animState(inA, tIn, "in"), animState(outA, tOut, "out"));
}

/** 範囲 [-half, half) に折り返す（流れる点・格子用）。 */
export function wrap(v: number, half: number): number {
  const size = half * 2;
  return ((((v + half) % size) + size) % size) - half;
}
