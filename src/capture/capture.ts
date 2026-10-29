// ms capture — サイトを台本どおりに操作し、スクリーンショットと注目領域（正規化矩形）を書き出す。
// 録画ではなく静止画＋座標にするのは、①高解像度で文字が潰れない ②毎回同じ絵になる
// ③カーソル・ズームを Remotion 側で正確に後付けできる、ため。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";
import { chromium } from "playwright-core";
import { ROOT } from "../spec/load";
import { SpecError } from "../spec/plan";

const Action = z.union([
  z.object({ click: z.string() }).strict(),
  z.object({ hover: z.string() }).strict(),
  z.object({ scroll: z.union([z.string(), z.number()]) }).strict(), // セレクタ（その要素を上端へ）か y 座標
  z.object({ wait: z.number().int().min(0) }).strict(), // ms
  z.object({ waitFor: z.string() }).strict(),
  z.object({ type: z.object({ selector: z.string(), text: z.string() }).strict() }).strict(),
  z.object({ eval: z.string() }).strict(), // ページ内で実行する式（最後の手段）
]);

export const CaptureSpec = z
  .object({
    $schema: z.string().optional(),
    baseUrl: z.string().url(),
    viewport: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).strict().default({ width: 1440, height: 900 }),
    scale: z.number().positive().default(2), // deviceScaleFactor。2 なら 4K 近くまで寄っても文字が潰れない
    outDir: z.string().default("shots"),
    /** アニメーション・トランジション・キャレットを止める（毎回同じ絵にするため） */
    freeze: z.boolean().default(true),
    css: z.string().optional(),
    /** Date.now を固定する（「◯日前」などの表示を安定させる） */
    fixedTime: z.string().default("2026-10-01T12:00:00+09:00"),
    shots: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
            path: z.string(),
            actions: z.array(Action).default([]),
            fullPage: z.boolean().default(false),
            clip: z.string().optional(), // この要素だけを撮る
            /** 名前 → セレクタ。screen レイヤーの camera / cursor / callouts から名前で参照する */
            regions: z.record(z.string(), z.string()).default({}),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

const FREEZE_CSS = `*,*::before,*::after{animation-play-state:paused!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}`;

export function chromePath() {
  const exe = join(ROOT, "node_modules", ".remotion", "chrome-headless-shell", "win64", "chrome-headless-shell-win64", "chrome-headless-shell.exe");
  if (!existsSync(exe)) throw new SpecError("Chrome が見つかりません。一度 `ms render` を実行すると Remotion が取得します");
  return exe;
}

export async function capture(file: string, opts: { only?: string[]; log?: (s: string) => void } = {}) {
  const log = opts.log ?? console.log;
  const abs = resolve(file);
  const raw = JSON.parse(readFileSync(abs, "utf8").replace(/^﻿/, ""));
  const r = CaptureSpec.safeParse(raw);
  if (!r.success) throw new SpecError(`capture 設定の形が不正です\n${r.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  const cfg = r.data;
  const outDir = resolve(dirname(abs), cfg.outDir);
  mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
  try {
    const context = await browser.newContext({ viewport: cfg.viewport, deviceScaleFactor: cfg.scale, reducedMotion: "reduce", locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    // 乱数を固定（ランダム表示のあるページでも毎回同じ絵にする）
    await context.addInitScript(() => {
      let s = 0x2f6b1a3d;
      Math.random = () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return ((s >>> 0) % 1_000_000) / 1_000_000;
      };
    });
    const results: { id: string; png: string; regions: string[] }[] = [];
    for (const shot of cfg.shots) {
      if (opts.only && !opts.only.includes(shot.id)) continue;
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(cfg.fixedTime));
      const url = new URL(shot.path, cfg.baseUrl).toString();
      const res = await page.goto(url, { waitUntil: "networkidle" });
      if (!res || !res.ok()) throw new SpecError(`${shot.id}: ${url} を開けません（${res?.status() ?? "応答なし"}）`);
      await page.evaluate(() => document.fonts.ready);
      if (cfg.freeze || cfg.css) await page.addStyleTag({ content: `${cfg.freeze ? FREEZE_CSS : ""}${cfg.css ?? ""}` });
      for (const a of shot.actions) {
        if ("click" in a) await page.click(a.click);
        else if ("hover" in a) await page.hover(a.hover);
        else if ("scroll" in a) {
          if (typeof a.scroll === "number") await page.evaluate((y) => window.scrollTo(0, y), a.scroll);
          else await page.locator(a.scroll).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY));
        } else if ("wait" in a) await page.waitForTimeout(a.wait);
        else if ("waitFor" in a) await page.waitForSelector(a.waitFor);
        else if ("type" in a) await page.fill(a.type.selector, a.type.text);
        else if ("eval" in a) await page.evaluate(a.eval);
      }
      await page.waitForTimeout(150); // レイアウト確定待ち

      // 撮影範囲（CSS px、ページ座標）
      const area = await page.evaluate(
        ({ fullPage, clip }) => {
          if (clip) {
            const el = document.querySelector(clip);
            if (!el) return null;
            const b = el.getBoundingClientRect();
            return { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height };
          }
          if (fullPage) return { x: 0, y: 0, w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight };
          return { x: scrollX, y: scrollY, w: innerWidth, h: innerHeight };
        },
        { fullPage: shot.fullPage, clip: shot.clip ?? null },
      );
      if (!area) throw new SpecError(`${shot.id}: clip の要素 "${shot.clip}" がありません`);

      const regions: Record<string, { x: number; y: number; w: number; h: number }> = {};
      for (const [name, sel] of Object.entries(shot.regions)) {
        const b = await page.locator(sel).first().evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
        }).catch(() => null);
        if (!b || b.w === 0 || b.h === 0) throw new SpecError(`${shot.id}: 領域 "${name}"（${sel}）が見つからないか、大きさが 0 です`);
        const round = (v: number) => Math.round(v * 1e5) / 1e5;
        // 撮影範囲の外にはみ出す部分は切り落とす（はみ出した矩形でカメラを寄せると引きの絵になる）
        const x0 = Math.max(b.x, area.x);
        const y0 = Math.max(b.y, area.y);
        const x1 = Math.min(b.x + b.w, area.x + area.w);
        const y1 = Math.min(b.y + b.h, area.y + area.h);
        if (x1 <= x0 || y1 <= y0) throw new SpecError(`${shot.id}: 領域 "${name}"（${sel}）が撮影範囲の外にあります（fullPage か scroll を使ってください）`);
        if (x0 !== b.x || y0 !== b.y || x1 !== b.x + b.w || y1 !== b.y + b.h) log(`  注意: ${shot.id} の領域 "${name}" は撮影範囲からはみ出したので切り落としました`);
        regions[name] = { x: round((x0 - area.x) / area.w), y: round((y0 - area.y) / area.h), w: round((x1 - x0) / area.w), h: round((y1 - y0) / area.h) };
      }

      const png = join(outDir, `${shot.id}.png`);
      if (shot.clip) await page.locator(shot.clip).first().screenshot({ path: png, animations: "disabled" });
      else await page.screenshot({ path: png, fullPage: shot.fullPage, animations: "disabled" });
      writeFileSync(join(outDir, `${shot.id}.regions.json`), `${JSON.stringify(regions, null, 2)}\n`);
      log(`  ${shot.id}: ${png}（領域 ${Object.keys(regions).length}）`);
      results.push({ id: shot.id, png, regions: Object.keys(regions) });
      await page.close();
    }
    return results;
  } finally {
    await browser.close();
  }
}
