import { describe, expect, it } from "vitest";
import { compile } from "../src/spec/plan";
import type { PlanAnim3D, PlanCamKey, PlanScene3D } from "../src/spec/plan";
import { loadBrand, resolvePath, ROOT } from "../src/spec/load";
import { SceneSpec } from "../src/spec/schema";
import { animState, cameraAt, cameraPath, glyphState, REST, rng, wrap } from "../src/remotion/motion3d";

const { brand, brandDir } = loadBrand("ab-loveless", ROOT);
const ctx = { brand, brandDir, specDir: ROOT, resolvePath };
const linear: [number, number, number, number] = [0, 0, 1, 1];
const key = (frame: number, x: number, extra: Partial<PlanCamKey> = {}): PlanCamKey => ({ frame, pos: [x, 0, 10], look: [x, 0, 0], roll: 0, fov: 40, bezier: linear, cut: false, ...extra });
const anim = (preset: PlanAnim3D["preset"], extra: Partial<PlanAnim3D> = {}): PlanAnim3D => ({ preset, frames: 10, bezier: linear, amount: 1, ...extra });
const scene3d = (camera: object, items: unknown[], extra: object = {}) =>
  SceneSpec.parse({
    version: 1,
    id: "t",
    brand: "ab-loveless",
    timing: { duration: 4, fps: 30, bpm: 120 },
    outputs: ["16x9", "9x16"],
    layers: [{ id: "s", type: "scene3d", camera, items, ...extra }],
  });
type S3 = PlanScene3D & { from: number };
const layer = (s: ReturnType<typeof scene3d>, out = "16x9") => compile(s, ctx, out, null).layers[0] as unknown as S3;

describe("乱数", () => {
  it("同じ seed なら同じ列、違う seed なら違う列", () => {
    const a = rng(5);
    const b = rng(5);
    const c = rng(6);
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect([c(), c(), c()]).not.toEqual(xs);
    expect(xs.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe("カメラ", () => {
  it("キーの間を補間し、範囲の外では端のキーで止まる", () => {
    const keys = [key(10, 0), key(20, 10)];
    expect(cameraPath(keys, 0).pos[0]).toBe(0);
    expect(cameraPath(keys, 15).pos[0]).toBe(5);
    expect(cameraPath(keys, 99).pos[0]).toBe(10);
  });
  it("cut のキーは、その時刻まで手前で止まってから切り替わる", () => {
    const keys = [key(0, 0), key(10, 4), key(10, -8, { cut: true }), key(20, -6)];
    expect(cameraPath(keys, 9).pos[0]).toBeCloseTo(3.6);
    expect(cameraPath(keys, 10).pos[0]).toBe(-8);
    expect(cameraPath(keys, 15).pos[0]).toBe(-7);
  });
  it("揺れは区間の中だけで、同じ入力なら同じ結果", () => {
    const s = { keys: [key(0, 0)], shake: [{ frame: 30, frames: 15, amp: 0.4, freq: 18 }], camPulse: null, seed: 3, fps: 30 };
    expect(cameraAt(s, 29).pos).toEqual([0, 0, 10]);
    expect(cameraAt(s, 45).pos).toEqual([0, 0, 10]);
    const mid = cameraAt(s, 33);
    expect(mid.pos).not.toEqual([0, 0, 10]);
    expect(Math.abs(mid.pos[0])).toBeLessThanOrEqual(0.4);
    expect(cameraAt(s, 33)).toEqual(mid);
    expect(cameraAt({ ...s, seed: 4 }, 33)).not.toEqual(mid);
  });
  it("拍の押し込みは見ている方向へ進む", () => {
    const s = { keys: [key(0, 0)], shake: [], camPulse: { firstFrame: 15, periodFrames: 15, push: 0.5, decay: 0.6 }, seed: 1, fps: 30 };
    expect(cameraAt(s, 14).pos[2]).toBe(10);
    expect(cameraAt(s, 15).pos[2]).toBeCloseTo(9.5);
    expect(cameraAt(s, 30).pos[2]).toBeCloseTo(9.5);
  });
});

describe("物の動き", () => {
  it("止まっている間は何も掛けない", () => {
    for (const p of ["fade", "fly", "slam", "drop", "spin", "shatter"] as const) expect(animState(anim(p), 1, "in")).toBe(REST);
    expect(animState(anim("none", { frames: 0 }), 0, "in")).toBe(REST);
  });
  it("fly は奥から来て、カメラ側へ去る。slam はカメラ側から来る", () => {
    expect(animState(anim("fly"), 0, "in").offset[2]).toBe(-40);
    expect(animState(anim("fly"), 0, "out").offset[2]).toBe(30);
    expect(animState(anim("slam"), 0, "in").offset[2]).toBe(8);
    expect(animState(anim("slam"), 0.99, "in").offset[2]).toBeLessThan(0.3);
    expect(animState(anim("fly", { amount: 0.5 }), 0, "in").offset[2]).toBe(-20);
  });
  it("shatter は入りで組み上がり、抜けで砕ける", () => {
    expect(animState(anim("shatter"), 0, "in").shatter).toBe(1);
    expect(animState(anim("shatter"), 0.75, "out").shatter).toBe(0.25);
  });
  it("1文字ずつ: 先頭の文字から動く", () => {
    const a = anim("drop", { by: "char", staggerFrames: 5 });
    const none = anim("none", { frames: 0 });
    expect(glyphState(a, none, 10, 100, 0, 3)).toEqual(REST); // 1文字目は着いた
    expect(glyphState(a, none, 10, 100, 2, 3).offset[1]).toBe(12); // 3文字目はまだ上
    const out = glyphState(none, anim("fade", { by: "char", staggerFrames: 5 }), 85, 100, 0, 3);
    expect(out.opacity).toBe(0.5); // 抜けも1文字目から
    expect(glyphState(none, anim("fade", { by: "char", staggerFrames: 5 }), 85, 100, 2, 3).opacity).toBe(1);
  });
  it("折り返し", () => {
    expect(wrap(6, 5)).toBe(-4);
    expect(wrap(-6, 5)).toBe(4);
    expect(wrap(3, 5)).toBe(3);
  });
});

describe("compile（scene3d）", () => {
  const text = { id: "a", kind: "text", text: "ゼツヤク" };
  it("既定のカメラ、文字の書体、フレームへの変換", () => {
    const l = layer(scene3d({}, [{ ...text, start: 1, end: 3, in: { preset: "slam", dur: { beat: 1 }, by: "char", stagger: 0.1 } }, { id: "p", kind: "points", drift: [0, 0, 30] }]));
    expect(l.keys).toEqual([{ frame: 0, pos: [0, 0, 10], look: [0, 0, 0], roll: 0, fov: 40, bezier: brand.motion.easing[brand.motion.defaultEase], cut: false }]);
    expect(l.items[0]).toMatchObject({ kind: "text", from: 30, to: 90, weight: 900, in: { preset: "slam", frames: 15, by: "char", staggerFrames: 3 }, out: { preset: "none", frames: 0 } });
    expect(l.items[1]).toMatchObject({ kind: "points", from: 0, to: 120, driftPerFrame: [0, 0, 1] });
    expect(l).toMatchObject({ pxW: 1920, pxH: 1080, fps: 30, fade: null });
  });
  it("使った書体を読み込む", () => {
    expect(compile(scene3d({}, [text]), ctx, "16x9", null).fonts.length).toBeGreaterThan(0);
  });
  it("縦長の出力では横の見える幅を保つ", () => {
    const s = scene3d({ fov: 40 }, [text]);
    const wide = layer(s, "16x9").keys[0].fov;
    const tall = layer(s, "9x16").keys[0].fov;
    const halfWidth = (fov: number, aspect: number) => Math.tan((fov * Math.PI) / 360) * aspect;
    expect(wide).toBe(40);
    expect(halfWidth(tall, 9 / 16)).toBeCloseTo(halfWidth(40, 16 / 9));
  });
  it("カメラの拍・揺れ・物の脈動を拍に合わせる", () => {
    const l = layer(scene3d({ shake: [{ t: { beat: 2 }, amp: 0.3, dur: 0.5 }], pulse: { push: 0.3 } }, [{ ...text, start: 0.7, pulse: { scale: 0.05 } }]));
    expect(l.shake).toEqual([{ frame: 30, frames: 15, amp: 0.3, freq: 18 }]);
    expect(l.camPulse).toMatchObject({ firstFrame: 0, periodFrames: 15, push: 0.3 });
    const item = l.items[0] as Extract<S3["items"][number], { kind: "text" }>;
    expect(item.pulse!.firstFrame).toBeCloseTo(9); // 物は 21f から。次の拍 30f まで 9f
  });
  it("時刻の誤りはエラー", () => {
    expect(() => layer(scene3d({ keys: [{ t: 1, pos: [0, 0, 5] }, { t: 1, pos: [0, 0, 6] }] }, [text]))).toThrow(/昇順/);
    expect(() => layer(scene3d({ keys: [{ t: 1, pos: [0, 0, 5] }, { t: 1, pos: [0, 0, 6], cut: true }] }, [text]))).not.toThrow();
    expect(() => layer(scene3d({}, [{ ...text, start: 3, end: 2 }]))).toThrow(/範囲/);
    expect(() => layer(scene3d({}, [text, text]))).toThrow(/重複/);
    expect(() => layer(scene3d({}, [{ ...text, style: "nope" }]))).toThrow(/nope/);
  });
});
