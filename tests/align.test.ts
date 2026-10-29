import { describe, expect, it } from "vitest";
import { align, parseLrc, parseSections, toLrc } from "../src/tools/align";

const HOP = 0.02;
/** 声のある区間を -15dB、行間の谷を -30dB、無音を -90dB にした包絡を作る */
function env(total: number, voiced: [number, number][], dips: number[] = []) {
  const e = new Float32Array(Math.round(total / HOP)).fill(-90);
  for (const [a, b] of voiced) for (let i = Math.round(a / HOP); i < Math.round(b / HOP); i++) e[i] = -15;
  for (const d of dips) for (let i = Math.round((d - 0.1) / HOP); i < Math.round(d / HOP); i++) e[i] = -30;
  return e;
}

describe("align", () => {
  it("セクション見出しと歌詞を読む。歌詞のないセクションは間奏", () => {
    const s = parseSections("intro　0:00〜0:04\n\nVerse　0:05〜0:15\nあいう\nえお\n\n【interlude】0:16〜0:20\n");
    expect(s.map((x) => [x.name, x.start, x.end, x.lines.length])).toEqual([["intro", 0, 4, 0], ["Verse", 5, 15, 2], ["interlude", 16, 20, 0]]);
  });
  it("無音明けの歌い出しと、谷の位置を行頭にする", () => {
    const sections = parseSections("intro 0:00〜0:04\nA 0:05〜0:15\nあいうえお\nかきくけこ\nB 0:15〜0:25\nさしすせそ\n");
    // A は 4.6s から声、9.0s に谷。B は歌が続いたまま 15.2s の谷から
    const rows = align(sections, env(26, [[4.6, 25]], [9.0, 15.2]));
    expect(rows.map((r) => r.text)).toEqual(["[間奏]", "あいうえお", "かきくけこ", "さしすせそ"]);
    expect(rows[1].t).toBeCloseTo(4.6, 1);
    expect(rows[2].t).toBeCloseTo(9.0, 1);
    expect(rows[3].t).toBeCloseTo(15.2, 1);
    expect(rows[2].gap).toBeGreaterThan(10);
  });
  it("谷が無ければ文字数比で置き、gap は null", () => {
    const rows = align(parseSections("A 0:01〜0:11\nああ\nああああああ\n"), env(12, [[1, 11]]));
    expect(rows[1].gap).toBeNull();
    expect(rows[1].t).toBeGreaterThan(2.5);
    expect(rows[1].t).toBeLessThan(4.5);
  });
  it("LRC を書いて読み戻せる", () => {
    const lrc = toLrc([{ t: 0, text: "[間奏]", section: "i", gap: null }, { t: 84.5, text: "うた", section: "a", gap: 12 }], { title: "T" });
    expect(lrc).toContain("[01:24.50]うた");
    expect(parseLrc(lrc)).toEqual([{ t: 0, text: "[間奏]" }, { t: 84.5, text: "うた" }]);
  });
});
