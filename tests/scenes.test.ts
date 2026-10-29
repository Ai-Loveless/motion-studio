import { describe, expect, it } from "vitest";
import { compile, fitCamera, speechUnits, splitCaption } from "../src/spec/plan";
import { loadBrand, resolvePath, ROOT } from "../src/spec/load";
import { SceneSpec } from "../src/spec/schema";

const { brand, brandDir } = loadBrand("the-guest-vocals", ROOT);
const durations: Record<string, number> = { "C:/vo/a.wav": 2, "C:/bgm.wav": 60 };
const ctx = {
  brand,
  brandDir,
  specDir: ROOT,
  resolvePath,
  mediaDuration: (p: string) => durations[p.split("\\").join("/")] ?? null,
  imageSize: (): [number, number] => [2000, 1000],
  regions: () => ({ btn: { x: 0.5, y: 0.5, w: 0.1, h: 0.05 } }),
};
const spec = (extra: object) => SceneSpec.parse({ version: 1, id: "t", brand: "the-guest-vocals", timing: {}, outputs: ["16x9"], ...extra });

describe("scenes", () => {
  it("尺はナレーション長＋前後余白、フェード分だけ前のシーンと重なる", () => {
    const plan = compile(
      spec({
        scenes: [
          { id: "a", duration: 3 },
          { id: "b", vo: { src: "C:/vo/a.wav", text: "x", lead: 0.5, tail: 0.5 } },
        ],
      }),
      ctx,
      "16x9",
      null,
    );
    const [a, b] = plan.scenes;
    expect([a.from, a.to]).toEqual([0, 90]);
    // brand の sceneTransition は fade 0.6s = 18f
    expect([b.from, b.to]).toEqual([72, 72 + 90]);
    expect(plan.durationInFrames).toBe(162);
    expect(plan.audio.find((x) => x.id === "vo-b")).toMatchObject({ from: 87, to: 147 });
    expect(plan.provisional).toEqual([]);
  });
  it("未収録のナレーションは文字数から仮尺にして provisional に記録", () => {
    const plan = compile(spec({ scenes: [{ id: "a", vo: { text: "あいうえおかきくけこ" } }] }), ctx, "16x9", null);
    expect(plan.provisional).toHaveLength(1);
    expect(plan.scenes[0].provisional).toBe(true);
  });
  it("BGM はナレーション区間と bgm 指定シーンで下がる", () => {
    const plan = compile(
      spec({
        audio: [{ id: "bgm", src: "C:/bgm.wav", duck: true }],
        scenes: [
          { id: "a", vo: { src: "C:/vo/a.wav", text: "x" } },
          { id: "b", duration: 2, bgm: 0, transition: { preset: "cut" } },
        ],
      }),
      ctx,
      "16x9",
      null,
    );
    const bgm = plan.audio.find((x) => x.id === "bgm")!;
    expect(bgm.duck!.intervals).toEqual([
      [12, 72, brand.audio.duckTo],
      [90, 150, 0],
    ]);
  });
  it("シーン内の音はシーン先頭基準で、尺を超えるとエラー", () => {
    const s = (end: number) =>
      spec({ scenes: [{ id: "a", duration: 1 }, { id: "b", duration: 2, transition: { preset: "cut" }, audio: [{ id: "t", src: "C:/bgm.wav", at: 0.5, end }] }] });
    expect(compile(s(1.5), ctx, "16x9", null).audio[0]).toMatchObject({ id: "b-t", from: 45, to: 75 });
    expect(() => compile(s(3), ctx, "16x9", null)).toThrow(/尺/);
  });
});

describe("screen", () => {
  it("注目領域は枠の縦横比に合わせ、画像内に収める", () => {
    const cam = fitCamera({ x: 0.9, y: 0.9, w: 0.05, h: 0.05 }, 0, [2000, 1000], 2);
    expect(cam.w / cam.h).toBeCloseTo(1); // 正規化上は 2:1 画像で 2:1 枠 → 1
    expect(cam.x + cam.w).toBeLessThanOrEqual(1 + 1e-9);
    expect(cam.y + cam.h).toBeLessThanOrEqual(1 + 1e-9);
  });
  it("region 名で camera / cursor を解決する", () => {
    const plan = compile(
      spec({ timing: { duration: 2 }, layers: [{ id: "s", type: "screen", src: "C:/x.png", camera: [{ t: 0, focus: "btn" }], cursor: [{ t: 0, at: "btn", click: true }] }] }),
      ctx,
      "16x9",
      null,
    );
    const l = plan.layers[0] as Extract<(typeof plan.layers)[0], { type: "screen" }>;
    expect(l.cursor[0]).toMatchObject({ x: 0.55, y: 0.525, click: true });
    expect(() =>
      compile(spec({ timing: { duration: 2 }, layers: [{ id: "s", type: "screen", src: "C:/x.png", camera: [{ t: 0, focus: "nope" }] }] }), ctx, "16x9", null),
    ).toThrow(/nope/);
  });
});

describe("テロップ", () => {
  it("／で分けて文字数比で区間を配る", () => {
    expect(splitCaption("ああ／あああああああ", 0, 100)).toEqual([
      { from: 0, to: 22, text: "ああ" },
      { from: 22, to: 100, text: "あああああああ" },
    ]);
  });
  it("英字は軽く数える", () => {
    expect(speechUnits("あいう ABC、")).toBeCloseTo(3 + 1.2);
  });
});

describe("jizura", () => {
  it("歌詞の時刻を秒に解決し、拍の位相をレイヤー先頭基準で渡す", () => {
    const plan = compile(
      spec({
        timing: { duration: 8, bpm: 120, beatOffset: 0.25 },
        outputs: ["9x16"],
        layers: [{ id: "ly", type: "jizura", start: 1, seed: 7, lines: [{ t: 1, text: "a/b" }, { t: { bar: 1 }, text: "c" }] }],
      }),
      ctx,
      "9x16",
      null,
    );
    const job = plan.jizura[0];
    expect(job).toMatchObject({ seed: 7, width: 1080, height: 1920, frameCount: 210, transparent: true });
    expect(job.lines).toEqual([{ t: 0, text: "a/b" }, { t: 1.25, text: "c" }]); // 1小節目 = 0.25 + 2.0s、レイヤーは 1s 始まり
    expect(job.beat!.bpm).toBe(120);
    expect(job.beat!.offset).toBeCloseTo(0.25); // (0.25 - 1.0) を拍の周期 0.5s で折り返す
    expect(plan.layers[0]).toMatchObject({ type: "plate", asset: job.asset, frameCount: 210 });
  });
  it("seed が違えば別の素材名（別キャッシュ）になる", () => {
    const mk = (seed: number) =>
      compile(spec({ timing: { duration: 2 }, layers: [{ id: "ly", type: "jizura", seed, lines: [{ t: 0, text: "a" }] }] }), ctx, "16x9", null).jizura[0].asset;
    expect(mk(1)).not.toBe(mk(2));
  });
});

describe("jizura の rules", () => {
  const mk = (rules: unknown[]) =>
    compile(
      spec({
        timing: { duration: 20 },
        layers: [{ id: "ly", type: "jizura", lines: [{ t: 0, text: "あお" }, { t: 5, text: "あか" }, { t: 10, text: "しろ" }], rules }],
      }),
      ctx,
      "16x9",
      null,
    ).jizura[0];
  it("match と range で行に当て、後ろの rule が上書きする", () => {
    const job = mk([
      { match: "あ", use: { enter: "blur", exit: "drift" } },
      { range: [4, 11], use: { enter: "type", cuts: 2 } },
    ]);
    expect(job.overrides).toEqual({ 0: { enter: "blur", exit: "drift" }, 1: { enter: "type", exit: "drift", cuts: 2 }, 2: { enter: "type", cuts: 2 } });
  });
  it("rules が無ければ overrides を持たない（既存のキャッシュキーを変えない）", () => {
    expect("overrides" in mk([])).toBe(false);
  });
  it("当てはまる行のない rule はエラー", () => {
    expect(() => mk([{ match: "みどり", use: { enter: "blur" } }])).toThrow(/当てはまる行/);
  });
});
