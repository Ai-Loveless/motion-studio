import { describe, expect, it } from "vitest";
import { compile } from "../src/spec/plan";
import { loadBrand, resolvePath, ROOT } from "../src/spec/load";
import { SceneSpec } from "../src/spec/schema";
import { followKeys, measure, orbitPos, placeLyrics, scriptOf, wrapLyric } from "../src/spec/lyrics3d";

const { brand, brandDir } = loadBrand("ab-loveless", ROOT);
const LRC = [
  { t: 10, text: "[間奏]" },
  { t: 12, text: "教室、公園、駅のホーム" },
  { t: 14, text: "デフォルメされた君の面影" },
  { t: 17, text: "消えない消えない消えない消えないよ" },
  { t: 20, text: "[間奏]" },
];
const ctx = { brand, brandDir, specDir: ROOT, resolvePath, lrc: () => LRC };

describe("折り返し", () => {
  it("文字の種類", () => {
    expect(["あ", "ア", "漢", "a", " ", "、", "（"].map(scriptOf)).toEqual(["hira", "kata", "kanji", "latin", "space", "close", "open"]);
  });
  it("短い行・明示の改行はそのまま", () => {
    expect(wrapLyric("強がって", 11)).toBe("強がって");
    expect(wrapLyric("a\nb", 1)).toBe("a\nb");
  });
  it("ひらがなの後の漢字で折り、送り仮名の前では折らない", () => {
    expect(wrapLyric("デフォルメされた君の面影", 11)).toBe("デフォルメされた\n君の面影");
    expect(wrapLyric("消えない消えない消えない消えないよ", 11)).toBe("消えない消えない\n消えない消えないよ");
  });
  it("英単語の途中では折らない。空白は行の端に残さない", () => {
    expect(wrapLyric("何処かで見かけていたheadphone girl", 11)).toBe("何処かで見かけていた\nheadphone girl");
    expect(wrapLyric("headphone girl君は今でも心に空いた穴を塞ぐ様に", 11).split("\n").every((r) => r === r.trim() && !/headphon$|^e /.test(r))).toBe(true);
  });
  it("句読点の前では折らない", () => {
    for (const row of wrapLyric("教室、公園、駅のホーム、商店街", 8).split("\n")) expect(row.startsWith("、")).toBe(false);
  });
  it("幅の見積もり（英字は約半分）", () => {
    expect(measure("ab\nあいう")).toEqual({ width: 3, rows: 2 });
  });
});

describe("並べ方とカメラ", () => {
  const params = { at: [0, 0, 0] as [number, number, number], size: 1, lineHeight: 1.2, spacing: 16, spread: [2, 1] as [number, number], tilt: 18, maxUnits: 11, seed: 3, fov: 40, distance: 7, side: 1, roll: 5, inFrames: 0, layerFrom: 0, layerTo: 300 };
  const lines = [
    { arrive: 60, end: 120, text: "強がって" },
    { arrive: 120, end: 150, text: "いつも独りで" },
    { arrive: 150, end: 200, text: "人間嫌いなんて捻くれてて" },
  ];
  const placed = placeLyrics(lines, params);
  it("奥へ並び、表示は次の行に着くまで。同じ seed なら同じ配置", () => {
    expect(placed.map((p) => p.at[2])).toEqual([0, -16, -32]);
    expect(placed.map((p) => [p.from, p.to])).toEqual([[60, 120], [120, 150], [150, 200]]); // 入りの長さ 0 なら歌い出しから
    expect(placeLyrics(lines, { ...params, inFrames: 10 })[0].from).toBe(50);
    expect(placeLyrics(lines, params)).toEqual(placed);
    expect(placeLyrics(lines, { ...params, seed: 4 })[1].at).not.toEqual(placed[1].at);
  });
  it("左右交互に向きと傾きを変え、長い行ほどカメラが離れる", () => {
    expect(placed.map((p) => p.rot[1])).toEqual([-18, 18, -18]);
    expect(placed.map((p) => p.roll)).toEqual([5, -5, 5]);
    // 折り返さない設定で長い行を置くと、収まるまで離れる
    const d = placeLyrics(lines, { ...params, maxUnits: 30 }).map((p) => p.eye[2] - p.at[2]);
    expect(d[0]).toBe(7);
    expect(d[2]).toBeGreaterThan(d[0]);
    // 傾けると手前の端が近づくので、傾けない時より離れる
    const flat = placeLyrics(lines, { ...params, maxUnits: 30, tilt: 0 }).map((p) => p.eye[2] - p.at[2]);
    expect(d[2]).toBeGreaterThan(flat[2]);
  });
  it("カメラは歌い出しに着き、間が短いと飛ぶ時間を縮める", () => {
    const keys = followKeys(placed, { travel: 20, drift: 1, approach: 10, ease: "snap", length: 300 });
    const arrivals = keys.filter((k) => k.ease === "snap");
    expect(arrivals.map((k) => k.frame)).toEqual([60, 120, 150]);
    expect(arrivals.map((k) => k.pos)).toEqual(placed.map((p) => p.eye));
    expect(keys.find((k) => k.frame === 132)).toBeDefined(); // 150 の行へは 30f の 6 割 = 18f 前に出る
    expect(keys[0].frame).toBe(0);
    expect(keys[keys.length - 1].frame).toBe(300);
    expect(keys.every((k, i) => i === 0 || k.frame > keys[i - 1].frame)).toBe(true);
  });
});

describe("並べ方の種類（fall / orbit）と切り替え（cut）", () => {
  const params = { at: [0, 0, 0] as [number, number, number], size: 1, lineHeight: 1.2, spacing: 16, spread: [2, 1] as [number, number], tilt: 18, maxUnits: 11, seed: 3, fov: 40, distance: 7, side: 1, roll: 5, inFrames: 0, layerFrom: 0, layerTo: 300 };
  const lines = [
    { arrive: 60, end: 120, text: "強がって" },
    { arrive: 120, end: 150, text: "いつも独りで" },
    { arrive: 150, end: 200, text: "人間嫌い" },
  ];
  it("fall は下へ並べ、カメラは上から落ちてくる", () => {
    const placed = placeLyrics(lines, { ...params, path: "fall" });
    expect(placed[1].at[1]).toBeLessThan(placed[0].at[1]);
    expect(placed[2].at[1]).toBeLessThan(placed[1].at[1]);
    expect(placed.every((p) => p.dir[1] === -1)).toBe(true);
    const keys = followKeys(placed, { travel: 20, drift: 1, approach: 10, ease: "snap", length: 300 });
    expect(keys[0].pos[1]).toBeCloseTo(placed[0].eye[1] + 10); // 1行目の上から
    const hold = keys.find((k) => k.frame === 100)!; // 2行目へ出る前（120 - 20）
    expect(hold.pos[1]).toBeCloseTo(placed[0].eye[1] - 1); // 止まっている間も少し落ちる
  });
  it("orbit は行の周りを回り込み、文字は正面を向く", () => {
    const placed = placeLyrics(lines, { ...params, path: "orbit", sweep: 40 });
    expect(placed.map((p) => p.orbit!.a0)).toEqual([-20, 20, -20]);
    expect(placed.every((p) => p.rot[1] === 0)).toBe(true);
    const keys = followKeys(placed, { travel: 20, drift: 1, approach: 10, ease: "snap", length: 300 });
    const leave = keys.find((k) => k.frame === 100)!;
    expect(leave.pos[0]).toBeCloseTo(orbitPos(placed[0], 20)[0]);
    expect(keys.some((k) => k.frame === 80)).toBe(true); // 回り込みの途中のキー
    // 半径は保たれる
    const r = Math.hypot(leave.pos[0] - placed[0].at[0], leave.pos[2] - placed[0].at[2]);
    expect(r).toBeCloseTo(placed[0].orbit!.radius);
  });
  it("cut は入りの頭で切り替え、飛ばない", () => {
    const placed = placeLyrics(lines, params);
    const keys = followKeys(placed, { travel: 20, drift: 1, approach: 10, length: 300, cut: true, lead: [12, 12, 12] });
    const cuts = keys.filter((k) => k.cut);
    expect(cuts.map((k) => k.frame)).toEqual([48, 108, 138]);
    expect(cuts.map((k) => k.pos)).toEqual(placed.map((p) => p.eye));
    // 切り替えの直前まで前の位置に留まる（同じ時刻に2つ、後ろが cut）
    for (const c of cuts) {
      const i = keys.indexOf(c);
      expect(keys[i - 1].frame).toBe(c.frame);
      expect(keys[i - 1].cut).toBeFalsy();
    }
  });
});

describe("compile（scene3d の lyrics）", () => {
  const spec = (lyr: object, camera: object = { follow: { item: "lyr", travel: 0.5, shake: 0.2 } }) =>
    SceneSpec.parse({
      version: 1,
      id: "t",
      brand: "ab-loveless",
      timing: { duration: 12, fps: 30, bpm: 120 },
      outputs: ["16x9"],
      layers: [{ id: "s", type: "scene3d", camera, items: [{ id: "lyr", kind: "lyrics", lrc: "x.lrc", lrcStart: 10, ...lyr }] }],
    });
  const layer = (s: ReturnType<typeof spec>) => compile(s, ctx as never, "16x9", null).layers[0] as never as { items: { id: string; from: number; to: number; text: string }[]; keys: { frame: number }[]; shake: { frame: number }[] };

  it("LRC の行を文字に展開し、[間奏] は前の行の終わりにする", () => {
    const l = layer(spec({}));
    expect(l.items.map((x) => x.id)).toEqual(["lyr-1", "lyr-2", "lyr-3"]);
    expect(l.items.map((x) => x.text)).toEqual(["教室、公園、駅のホーム", "デフォルメされた\n君の面影", "消えない消えない\n消えない消えないよ"]);
    expect(l.items[2].to).toBe(300); // 20 秒の [間奏] - lrcStart 10
  });
  it("次の行はカメラが飛び立ってから入る", () => {
    const l = layer(spec({}));
    // 既定の入り（fade 0.35 秒 = 11f）は飛ぶ時間（15f）より短いので、入りの長さで決まる
    expect(l.items[1].from).toBe(120 - 11);
    // 入りが飛ぶ時間より長いときは、飛び立つ時刻まで遅らせる
    const slow = layer(spec({ in: { preset: "fade", dur: 2 } }));
    expect(slow.items[1].from).toBe(120 - 15);
    expect(slow.items[2].from).toBe(210 - 15);
  });
  it("歌い出しにカメラが着き、着いた瞬間に揺れる", () => {
    const l = layer(spec({}));
    for (const f of [60, 120, 210]) expect(l.keys.some((k) => k.frame === f)).toBe(true);
    expect(l.shake.map((s) => s.frame)).toEqual([60, 120, 210]);
  });
  it("範囲で歌詞を切る", () => {
    const l = layer(spec({ start: 3, end: 8 })); // 2 秒の行は範囲の前なので落ちる
    expect(l.items.map((x) => x.text.slice(0, 4))).toEqual(["デフォル", "消えない"]);
    expect(l.items[1].to).toBe(240);
  });
  it("cut では入りの頭で切り替え、前の行はそこで抜け終わる", () => {
    const l = layer(spec({ in: { preset: "slam", dur: 0.4 } }, { follow: { item: "lyr", cut: true } }));
    const s3 = l as never as { items: { from: number; to: number }[]; keys: { frame: number; cut: boolean }[] };
    expect(s3.items.map((x) => x.from)).toEqual([60 - 12, 120 - 12, 210 - 12]);
    expect(s3.items[0].to).toBe(120 - 12);
    expect(s3.keys.filter((k) => k.cut).map((k) => k.frame)).toEqual([48, 108, 198]);
  });
  it("雨は 1 フレームあたりの落ちる量にする", () => {
    const s = SceneSpec.parse({
      version: 1, id: "t", brand: "ab-loveless", timing: { duration: 4, fps: 30 }, outputs: ["16x9"],
      layers: [{ id: "s", type: "scene3d", items: [{ id: "r", kind: "rain", speed: 30, slant: 0.2 }] }],
    });
    const it3 = (compile(s, ctx as never, "16x9", null).layers[0] as never as { items: { kind: string; fallPerFrame: number; slant: number }[] }).items[0];
    expect(it3).toMatchObject({ kind: "rain", fallPerFrame: 1, slant: 0.2 });
  });
  it("誤りはエラー", () => {
    expect(() => layer(spec({ lines: [{ t: 1, text: "a" }] }))).toThrow(/どちらか一方/);
    expect(() => layer(spec({ start: 11, end: 12 }))).toThrow(/歌詞の行がありません/);
    expect(() => layer(spec({}, { follow: { item: "nope" } }))).toThrow(/nope/);
    expect(() => layer(spec({}, { follow: { item: "lyr" }, keys: [{ t: 0, pos: [0, 0, 5] }] }))).toThrow(/一緒に使えません/);
  });
});
