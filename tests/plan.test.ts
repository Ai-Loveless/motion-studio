import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { compile, SpecError, substitute, toSeconds } from "../src/spec/plan";
import { loadBrand, resolvePath, resolveSong, ROOT } from "../src/spec/load";
import { SceneSpec } from "../src/spec/schema";

const { brand, brandDir } = loadBrand("ab-loveless", ROOT);
const ctx = { brand, brandDir, specDir: ROOT, resolvePath };
const spec = (layers: unknown[], extra: object = {}) =>
  SceneSpec.parse({ version: 1, id: "t", brand: "ab-loveless", timing: { duration: 4, bpm: 120 }, outputs: ["16x9"], layers, ...extra });

describe("時刻", () => {
  const timing = { bpm: 120, beatOffset: 0.5, beatsPerBar: 4 };
  it("拍・小節を秒へ", () => {
    expect(toSeconds(2, timing)).toBe(2);
    expect(toSeconds({ beat: 2 }, timing)).toBe(1.5);
    expect(toSeconds({ bar: 1 }, timing)).toBe(2.5);
  });
  it("bpm なしで拍指定はエラー", () => {
    expect(() => toSeconds({ beat: 1 }, { beatOffset: 0, beatsPerBar: 4 })).toThrow(SpecError);
  });
});

describe("compile", () => {
  it("フレームと色トークンを解決する", () => {
    const plan = compile(spec([{ id: "bg", type: "solid", color: "$night", start: { beat: 2 } }]), ctx, "16x9", null);
    expect(plan.durationInFrames).toBe(120);
    expect(plan.layers[0]).toMatchObject({ from: 30, to: 120, color: "#16213e" });
  });
  it("未知の色トークン・文字スタイル・尺超過はエラー", () => {
    expect(() => compile(spec([{ id: "a", type: "solid", color: "$nope" }]), ctx, "16x9", null)).toThrow(/nope/);
    expect(() => compile(spec([{ id: "a", type: "text", text: "x", style: "nope" }]), ctx, "16x9", null)).toThrow(/nope/);
    expect(() => compile(spec([{ id: "a", type: "solid", color: "#000000", end: 9 }]), ctx, "16x9", null)).toThrow(/尺/);
  });
  it("文字サイズは短辺比、使う書体だけ読み込む", () => {
    const plan = compile(spec([{ id: "t", type: "text", text: "x", style: "title" }]), ctx, "16x9", null);
    const t = plan.layers[0] as Extract<typeof plan.layers[0], { type: "text" }>;
    expect(t.style.sizePx).toBe(Math.round(0.07 * 1080));
    expect(plan.fonts).toHaveLength(1);
  });
  it("歌詞行は次の行の頭まで表示", () => {
    const plan = compile(spec([{ id: "l", type: "lyrics", lines: [{ t: 0, text: "a" }, { t: { bar: 1 }, text: "b" }] }]), ctx, "16x9", null);
    const l = plan.layers[0] as Extract<typeof plan.layers[0], { type: "lyrics" }>;
    expect(l.lines).toEqual([{ from: 0, to: 60, text: "a" }, { from: 60, to: 120, text: "b" }]);
  });
  it("variant の変数を置換し、未定義はエラー", () => {
    const s = spec([{ id: "t", type: "text", text: "${name}" }], { variants: [{ id: "v", vars: { name: "A" } }] });
    expect((compile(s, ctx, "16x9", "v").layers[0] as { text: string }).text).toBe("A");
    expect(() => substitute("${x}", {})).toThrow(SpecError);
  });
  it("素材名はパスから決まり、plan をまたいで衝突しない", () => {
    const a = compile(spec([{ id: "i", type: "image", src: "C:/x/a.png" }]), ctx, "16x9", null);
    const b = compile(spec([{ id: "i", type: "image", src: "C:/x/b.png" }]), ctx, "16x9", null);
    expect(Object.keys(a.assets)[0]).not.toBe(Object.keys(b.assets)[0]);
  });
});

describe("song_manifest", () => {
  it("配信用音源・BPM・区間を解決", () => {
    const r = resolveSong({ manifest: join(ROOT, "tests/fixtures/song_manifest.json"), track: "master_audio", segment: "ed_segment", prefer: "distribution_export" }, ROOT);
    expect(r).toMatchObject({ audio: "C:/nowhere/dist.wav", bpm: 120, startSec: 30, durationSec: 10, sha256: "def" });
  });
});
