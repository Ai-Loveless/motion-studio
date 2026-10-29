// ms align — セクション単位の時刻が付いた歌詞と、ボーカルだけの音声から、行ごとの歌い出し時刻（LRC）を作る。
// ボーカルは「2mix − インスト」で作れる（同じ長さ・同じ頭出しの書き出しなら位相反転でほぼ完全に消える）。
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { SpecError } from "../spec/plan";

export type Section = { name: string; start: number; end: number; lines: string[] };

/** 「Verse　0:25〜0:36」＋歌詞行、の並びを読む。歌詞行のないセクションは間奏として扱う。 */
export function parseSections(text: string): Section[] {
  const out: Section[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(.*?)[\s　]*(\d+):(\d{2})\s*[〜~～\-–]\s*(\d+):(\d{2})\s*$/.exec(line);
    if (m) out.push({ name: m[1].replace(/[【】\[\]]/g, "").trim(), start: +m[2] * 60 + +m[3], end: +m[4] * 60 + +m[5], lines: [] });
    else if (out.length) out[out.length - 1].lines.push(line);
    else throw new SpecError(`最初のセクション見出し（例: Verse 0:25〜0:36）より前に歌詞があります: ${line}`);
  }
  if (!out.length) throw new SpecError("セクション見出しが見つかりません");
  return out;
}

const HOP = 0.02; // 秒

/** 音量の包絡（dBFS、20ms ごと） */
export function envelope(file: string): Float32Array {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new SpecError(`音声を読めません: ${file}\n${r.stderr}`);
  const pcm = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.byteLength / 4));
  const win = Math.round(16000 * HOP);
  const env = new Float32Array(Math.floor(pcm.length / win));
  for (let i = 0; i < env.length; i++) {
    let s = 0;
    for (let k = 0; k < win; k++) s += pcm[i * win + k] ** 2;
    env[i] = 10 * Math.log10(s / win + 1e-12);
  }
  return env;
}

export type Aligned = { t: number; text: string; section: string; gap: number | null };

type Dip = { at: number; onset: number; prom: number };

/**
 * 音量の「谷」を探す。ボーカルは残響や重ね録りで無音にならないことが多いので、
 * 絶対的な無音ではなく、前後 0.6 秒の山に対してどれだけ落ちたか（prom, dB）で測る。
 * onset は谷のあと音量がいちばん急に立ち上がる位置（＝次のフレーズの歌い出し）。
 */
export function findDips(env: Float32Array, minProm = 5): Dip[] {
  const sm = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) {
    let s = 0;
    let n = 0;
    for (let k = -1; k <= 1; k++) if (env[i + k] !== undefined) (s += Math.max(env[i + k], -70)), n++;
    sm[i] = s / n;
  }
  const R = Math.round(0.15 / HOP);
  const W = Math.round(0.6 / HOP);
  const dips: Dip[] = [];
  for (let i = R; i < sm.length - R; i++) {
    let isMin = true;
    for (let k = -R; k <= R && isMin; k++) if (sm[i + k] < sm[i] || (sm[i + k] === sm[i] && k < 0)) isMin = false;
    if (!isMin) continue;
    let l = -Infinity;
    let r = -Infinity;
    for (let k = 1; k <= W; k++) {
      if (i - k >= 0) l = Math.max(l, sm[i - k]);
      if (i + k < sm.length) r = Math.max(r, sm[i + k]);
    }
    const prom = Math.min(l, r) - sm[i];
    if (prom < minProm) continue;
    let onset = i;
    let steep = -Infinity;
    for (let j = i; j < Math.min(sm.length - 2, i + Math.round(0.4 / HOP)); j++) {
      const d = sm[j + 2] - sm[j];
      if (d > steep) (steep = d), (onset = j + 1);
    }
    dips.push({ at: i, onset, prom });
  }
  return dips;
}

/**
 * 各セクションの1行目は、直前が無音ならそこから最初に声が出る位置、歌が続いているなら見出しの時刻に近い谷。
 * 残りの行頭は、文字数比から見込まれる位置に近く、かつ深い谷を選ぶ。
 * gap はその行頭の谷の深さ（dB）。浅いほど自信がない。null は谷が見つからず見込み位置に置いた行。
 */
export function align(sections: Section[], env: Float32Array, opts: { minProm?: number } = {}): Aligned[] {
  const dips = findDips(env, opts.minProm ?? 5);
  const idx = (t: number) => Math.round(t / HOP);
  const meanDb = (a: number, b: number) => {
    let s = 0;
    let n = 0;
    for (let i = Math.max(0, a); i < Math.min(env.length, b); i++) (s += Math.max(env[i], -90)), n++;
    return n ? s / n : -90;
  };
  const out: Aligned[] = [];
  sections.forEach((sec, si) => {
    if (!sec.lines.length) {
      out.push({ t: sec.start, text: "[間奏]", section: sec.name, gap: null });
      return;
    }
    const next = sections[si + 1];
    const secEnd = idx(next ? next.start : Math.min(sec.end + 1, env.length * HOP));
    // 1行目
    let first: number;
    let firstGap: number | null = null;
    if (meanDb(idx(sec.start - 1.6), idx(sec.start - 0.8)) < -45) {
      first = idx(sec.start - 0.8);
      while (first < secEnd && env[first] < -40) first++;
    } else {
      let best: Dip | null = null;
      let bestScore = -Infinity;
      for (const d of dips) {
        const dt = Math.abs(d.onset * HOP - sec.start);
        if (dt > 1.2) continue;
        const score = d.prom / 6 - 1.5 * dt;
        if (score > bestScore) (bestScore = score), (best = d);
      }
      first = best ? best.onset : idx(sec.start);
      firstGap = best ? best.prom : null;
    }
    if (first >= secEnd) throw new SpecError(`セクション "${sec.name}"（${sec.start}s〜）に声が見つかりません。時刻を確認してください`);
    let last = Math.min(secEnd, env.length - 1);
    while (last > first && env[last] < -40) last--;

    const chars = sec.lines.map((l) => [...l.replace(/\s/g, "")].length);
    const total = chars.reduce((a, b) => a + b, 0);
    out.push({ t: first * HOP, text: sec.lines[0], section: sec.name, gap: firstGap });
    let acc = 0;
    let prev = first;
    for (let li = 1; li < sec.lines.length; li++) {
      acc += chars[li - 1];
      const expected = first + ((last - first) * acc) / total;
      let best: Dip | null = null;
      let bestScore = -Infinity;
      for (const d of dips) {
        if (d.onset <= prev + idx(0.5) || d.onset >= last - idx(0.3)) continue;
        const score = d.prom / 6 - 0.6 * Math.abs(d.onset - expected) * HOP;
        if (score > bestScore) (bestScore = score), (best = d);
      }
      // 見込み位置から遠すぎる谷は採らない（別の行の切れ目を拾っている）
      const tooFar = best ? Math.abs(best.onset - expected) * HOP > Math.max(2.5, ((last - first) * HOP) / sec.lines.length) : true;
      if (best && !tooFar) {
        out.push({ t: best.onset * HOP, text: sec.lines[li], section: sec.name, gap: best.prom });
        prev = best.onset;
      } else {
        const t = Math.max(prev + idx(0.5), Math.round(expected));
        out.push({ t: t * HOP, text: sec.lines[li], section: sec.name, gap: null });
        prev = t;
      }
    }
  });
  return out;
}

const stamp = (t: number) => `[${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}]`;

export const toLrc = (rows: Aligned[], meta: { title?: string; artist?: string } = {}) =>
  `${meta.title ? `[ti:${meta.title}]\n` : ""}${meta.artist ? `[ar:${meta.artist}]\n` : ""}${rows.map((r) => `${stamp(r.t)}${r.text}`).join("\n")}\n`;

/** LRC → 行。時刻のない行は読み飛ばす。 */
export function parseLrc(text: string): { t: number; text: string }[] {
  const out: { t: number; text: string }[] = [];
  for (const raw of text.replace(/^﻿/, "").replace(/\r/g, "").split("\n")) {
    const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(raw.trim());
    if (m && m[3].trim()) out.push({ t: +m[1] * 60 + +m[2], text: m[3].trim() });
  }
  return out;
}

export function runAlign(sectionsFile: string, vocalFile: string, outFile: string, meta: { title?: string; artist?: string }, opts: { minProm?: number } = {}) {
  const sections = parseSections(readFileSync(sectionsFile, "utf8"));
  const rows = align(sections, envelope(vocalFile), opts);
  writeFileSync(outFile, toLrc(rows, meta));
  return rows;
}
