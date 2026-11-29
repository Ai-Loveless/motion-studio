import { describe, expect, it } from "vitest";
import { Easing } from "remotion";
import { compile } from "../src/spec/plan";
import type { PlanAnim, PlanPulse } from "../src/spec/plan";
import { loadBrand, resolvePath, ROOT } from "../src/spec/load";
import { SceneSpec } from "../src/spec/schema";
import { animStyle, backOut, bezierAt, flickerAt, isTextLevel, presetStyle, progress, pulseEnv, pulseStyle, trackExtra } from "../src/remotion/motion";

const { brand, brandDir } = loadBrand("ab-loveless", ROOT);
const ctx = { brand, brandDir, specDir: ROOT, resolvePath };
const spec = (layers: unknown[], extra: object = {}) =>
  SceneSpec.parse({ version: 1, id: "t", brand: "ab-loveless", timing: { duration: 4, fps: 30, bpm: 120 }, outputs: ["16x9"], layers, ...extra });
const linear: [number, number, number, number] = [0, 0, 1, 1];
const anim = (preset: PlanAnim["preset"], extra: Partial<PlanAnim> = {}): PlanAnim => ({ preset, frames: 10, bezier: linear, ...extra });

describe("イージング", () => {
  it("Remotion の Easing.bezier と一致する", () => {
    for (const b of [[0.2, 0, 0, 1], [0.4, 0, 1, 1], [0.16, 1, 0.3, 1], [0, 0, 1, 1]] as [number, number, number, number][]) {
      for (const x of [0, 0.1, 0.33, 0.5, 0.8, 1]) expect(bezierAt(b, x)).toBeCloseTo(Easing.bezier(...b)(x), 5);
    }
  });
  it("pop は途中で 1 を超え、1 で終わる", () => {
    expect(backOut(0)).toBeCloseTo(0);
    expect(backOut(1)).toBeCloseTo(1);
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map(backOut))).toBeGreaterThan(1.05);
  });
  it("flicker は消灯で始まり点灯で終わる", () => {
    expect(flickerAt(0)).toBe(0);
    expect(flickerAt(0.99)).toBe(1);
    expect(flickerAt(1)).toBe(1);
  });
});

describe("入り・抜け", () => {
  it("入りが終わったら何も掛けない（既存の型も同じ）", () => {
    for (const p of ["fade", "rise", "scale", "blur", "wipe-left", "pop", "slide-left", "flicker"] as const) {
      expect(animStyle(10, 60, anim(p), "in")).toEqual({});
      expect(animStyle(30, 60, anim(p), "out")).toEqual({});
    }
  });
  it("抜けは終わりから数える", () => {
    expect(animStyle(55, 60, anim("fade"), "out")).toEqual({ opacity: 0.5 });
    expect(animStyle(5, 60, anim("slide-left"), "in").transform).toBe("translateX(4%)");
  });
  it("1文字ずつ: 入りは遅らせ、抜けは早める", () => {
    const a = anim("rise", { by: "char", staggerFrames: 2 });
    expect(progress(4, 60, a, "in", 0)).toBe(0.4);
    expect(progress(4, 60, a, "in", 4)).toBe(0); // 3文字目はまだ
    expect(progress(52, 60, a, "out", 4)).toBe(0.4); // 先に抜ける文字
    expect(presetStyle(a, 0.5, "glyph").transform).toBe("translateY(0.25em)"); // 直線は誤差なし
  });
  it("字間は track だけが足す", () => {
    expect(trackExtra(anim("track"), 0)).toBe(0.5);
    expect(trackExtra(anim("track"), 1)).toBe(0);
    expect(trackExtra(anim("fade"), 0)).toBe(0);
  });
  it("文字の側で描く型の判定", () => {
    expect(isTextLevel(anim("mask-up"))).toBe(true);
    expect(isTextLevel(anim("fade"))).toBe(false);
    expect(isTextLevel(anim("fade", { by: "char", staggerFrames: 1 }))).toBe(true);
    expect(isTextLevel(anim("none", { frames: 0 }))).toBe(false);
  });
});

describe("拍の脈動", () => {
  const pulse: PlanPulse = { firstFrame: 5, periodFrames: 15, scale: 0.1, opacity: 0.5, decay: 0.6 };
  it("拍の瞬間に最大、decay の後は 0、最初の拍より前は 0", () => {
    expect(pulseEnv(pulse, 4)).toBe(0);
    expect(pulseEnv(pulse, 5)).toBe(1);
    expect(pulseEnv(pulse, 20)).toBe(1);
    expect(pulseEnv(pulse, 5 + 9)).toBe(0);
    expect(pulseEnv(pulse, 5 + 4.5)).toBeCloseTo(0.25);
  });
  it("CSS へ", () => {
    expect(pulseStyle(pulse, 5)).toEqual({ transform: "scale(1.1)", opacity: 0.5 });
    expect(pulseStyle(pulse, 4)).toEqual({});
    expect(pulseStyle(null, 5)).toEqual({});
  });
});

describe("compile（型の追加分）", () => {
  it("1文字送りのずれをフレームに直す。指定が無ければ枠全体のまま", () => {
    const plan = compile(
      spec([
        { id: "a", type: "text", text: "x", in: { preset: "rise", by: "char", stagger: 0.1, dur: 0.5 } },
        { id: "b", type: "text", text: "x", in: { preset: "rise" } },
      ]),
      ctx,
      "16x9",
      null,
    );
    expect(plan.layers[0].in).toMatchObject({ preset: "rise", frames: 15, by: "char", staggerFrames: 3 });
    expect(plan.layers[1].in).not.toHaveProperty("by");
    expect(plan.layers[1].pulse).toBeNull();
  });
  it("文字専用の型を文字以外に使うとエラー", () => {
    expect(() => compile(spec([{ id: "a", type: "solid", color: "#000000", in: { preset: "mask-up" } }]), ctx, "16x9", null)).toThrow(/専用/);
    expect(() => compile(spec([{ id: "a", type: "solid", color: "#000000", out: { preset: "fade", by: "char" } }]), ctx, "16x9", null)).toThrow(/専用/);
  });
  it("脈動はレイヤーの開始位置にかかわらず拍に乗る", () => {
    // 120BPM・30fps → 1拍 15f。beatOffset 0.1s = 3f
    const s = spec(
      [
        { id: "a", type: "solid", color: "#000000", pulse: { scale: 0.05 } },
        { id: "b", type: "solid", color: "#000000", start: 1, pulse: { opacity: 0.4, every: 2, offset: 1 } },
      ],
      { timing: { duration: 4, fps: 30, bpm: 120, beatOffset: 0.1 } },
    );
    const [a, b] = compile(s, ctx, "16x9", null).layers;
    expect(a.pulse).toMatchObject({ periodFrames: 15, scale: 0.05, opacity: 0, decay: 0.6 });
    expect(a.pulse!.firstFrame).toBeCloseTo(3);
    // b: 全体 18f, 48f, 78f… に打つ。開始 30f なので、レイヤー基準で 18f
    expect(b.pulse!.periodFrames).toBe(30);
    expect(b.pulse!.firstFrame).toBeCloseTo(18);
  });
  it("シーンの中でも全体の拍に合う", () => {
    const s = SceneSpec.parse({
      version: 1,
      id: "t",
      brand: "ab-loveless",
      timing: { fps: 30, bpm: 120 },
      outputs: ["16x9"],
      scenes: [
        { id: "one", duration: 0.7, layers: [{ id: "x", type: "solid", color: "#000000" }] },
        { id: "two", duration: 2, transition: { preset: "cut" }, layers: [{ id: "y", type: "solid", color: "#000000", pulse: { scale: 0.05 } }] },
      ],
    });
    // シーン two は 21f から。次の拍は全体 30f → レイヤー基準 9f
    expect(compile(s, ctx, "16x9", null).scenes[1].layers[0].pulse!.firstFrame).toBeCloseTo(9);
  });
  it("bpm が無い pulse・効果の無い pulse はエラー", () => {
    const noBpm = SceneSpec.parse({ version: 1, id: "t", brand: "ab-loveless", timing: { duration: 2 }, outputs: ["16x9"], layers: [{ id: "a", type: "solid", color: "#000000", pulse: { scale: 0.1 } }] });
    expect(() => compile(noBpm, ctx, "16x9", null)).toThrow(/bpm/);
    expect(() => spec([{ id: "a", type: "solid", color: "#000000", pulse: {} }])).toThrow();
  });
});
