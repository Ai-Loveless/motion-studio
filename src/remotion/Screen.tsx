// 画面キャプチャ＋カメラ（ズーム・パン）＋疑似カーソル＋強調枠。
// 座標はすべて元画像の正規化座標。カメラで変形した内側の箱に描くので、ズームしても位置がずれない。
import React from "react";
import { Easing, Img, staticFile } from "remotion";
import type { Bezier, NBox, PlanLayer } from "../spec/plan";

type ScreenLayer = Extract<PlanLayer, { type: "screen" }>;

/** キーフレーム列を frame で補間する。区間のイージングは到着側キーのもの。 */
function sample<T extends { frame: number; bezier: Bezier }>(keys: T[], frame: number, lerp: (a: T, b: T, p: number) => T): T {
  if (frame <= keys[0].frame) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (frame < b.frame) {
      const p = Easing.bezier(...b.bezier)((frame - a.frame) / (b.frame - a.frame));
      return lerp(a, b, p);
    }
  }
  return keys[keys.length - 1];
}

const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const mixBox = (a: NBox, b: NBox, p: number): NBox => ({ x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), w: mix(a.w, b.w, p), h: mix(a.h, b.h, p) });

const CLICK_FRAMES = 14;

export const Screen: React.FC<{ layer: ScreenLayer; frame: number }> = ({ layer, frame }) => {
  const cam = sample(layer.camera, frame, (a, b, p) => ({ ...b, box: mixBox(a.box, b.box, p) })).box;
  // 元画像 1px が出力上で何 px になるか（カメラ矩形の縦横比は枠と同じなので幅だけで決まる）
  const s = layer.pxW / (cam.w * layer.imgW);
  const inner: React.CSSProperties = {
    position: "absolute",
    width: layer.imgW * s,
    height: layer.imgH * s,
    left: -cam.x * layer.imgW * s,
    top: -cam.y * layer.imgH * s,
  };
  const pct = (v: number) => `${v * 100}%`;

  let cursorEl: React.ReactNode = null;
  if (layer.cursor.length && frame >= layer.cursor[0].frame) {
    const c = sample(layer.cursor, frame, (a, b, p) => ({ ...b, x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), click: false }));
    const lastClick = [...layer.cursor].reverse().find((k) => k.click && k.frame <= frame && frame < k.frame + CLICK_FRAMES);
    const cp = lastClick ? (frame - lastClick.frame) / CLICK_FRAMES : 1;
    const press = lastClick ? 1 - 0.18 * Math.sin(Math.min(1, cp * 2) * Math.PI) : 1;
    const size = layer.cursorPx;
    const appear = Math.min(1, (frame - layer.cursor[0].frame) / 6);
    cursorEl = (
      <div style={{ position: "absolute", left: pct(c.x), top: pct(c.y), opacity: appear }}>
        {lastClick ? (
          <div
            style={{
              position: "absolute",
              width: size * 2.2,
              height: size * 2.2,
              left: -size * 1.1,
              top: -size * 1.1,
              borderRadius: "50%",
              border: `${Math.max(2, size * 0.08)}px solid ${layer.accent}`,
              transform: `scale(${0.3 + cp * 0.9})`,
              opacity: 1 - cp,
            }}
          />
        ) : null}
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          style={{ position: "absolute", left: -size * 0.12, top: -size * 0.06, transform: `scale(${press})`, transformOrigin: "12% 6%", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}
        >
          <path d="M3 1.5 L3 19.5 L8 14.8 L11.3 22 L14.6 20.5 L11.4 13.5 L18.2 13.5 Z" fill="#ffffff" stroke="#111111" strokeWidth={1.4} strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", backgroundColor: layer.background }}>
      <div style={inner}>
        <Img src={staticFile(layer.asset)} style={{ width: "100%", height: "100%", display: "block" }} />
        {layer.callouts.map((c, i) => {
          if (frame < c.from || frame >= c.to) return null;
          const p = Easing.bezier(0.2, 0, 0, 1)(Math.min(1, (frame - c.from) / 10));
          const pad = layer.cursorPx * 0.25;
          const bw = Math.max(3, layer.cursorPx * 0.09);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: `calc(${pct(c.box.x)} - ${pad}px)`,
                top: `calc(${pct(c.box.y)} - ${pad}px)`,
                width: `calc(${pct(c.box.w)} + ${pad * 2}px)`,
                height: `calc(${pct(c.box.h)} + ${pad * 2}px)`,
                border: `${bw}px solid ${c.color}`,
                borderRadius: pad * 1.5,
                boxShadow: `0 0 0 ${9999 * p}px rgba(0,0,0,${0.35 * p})`,
                opacity: p,
              }}
            >
              {c.label && layer.label ? (
                <div
                  style={{
                    position: "absolute",
                    left: -bw,
                    bottom: `calc(100% + ${pad}px)`,
                    padding: `${pad * 0.6}px ${pad * 1.4}px`,
                    background: c.color,
                    color: "#ffffff",
                    borderRadius: pad,
                    whiteSpace: "nowrap",
                    fontFamily: layer.label.family,
                    fontWeight: layer.label.weight,
                    fontSize: layer.label.sizePx,
                    letterSpacing: `${layer.label.tracking}em`,
                  }}
                >
                  {c.label}
                </div>
              ) : null}
            </div>
          );
        })}
        {cursorEl}
      </div>
    </div>
  );
};
