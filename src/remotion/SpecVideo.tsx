// RenderPlan をそのまま描くだけのコンポーネント。ここで値を決めない（決めるのは plan.ts）。
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PlanAnim, PlanAudio, PlanLayer, PlanScene, PlanTextStyle, RenderPlan } from "../spec/plan";
import { Screen } from "./Screen";

const FontsReady = createContext(false);

export const SpecVideo: React.FC<{ plan: RenderPlan }> = ({ plan }) => {
  const ready = useFonts(plan);
  return (
    <FontsReady.Provider value={ready}>
      <AbsoluteFill style={{ backgroundColor: "#000" }}>
        {plan.scenes.map((sc) => (
          <Sequence key={sc.id} from={sc.from} durationInFrames={sc.to - sc.from} layout="none">
            <SceneView scene={sc} plan={plan} />
          </Sequence>
        ))}
        {plan.layers.map((l) => (
          <Sequence key={l.id} from={l.from} durationInFrames={l.to - l.from} layout="none">
            <LayerView layer={l} plan={plan} />
          </Sequence>
        ))}
        {plan.captions ? <Captions plan={plan} /> : null}
        {plan.audio.map((a) => (
          <Sequence key={a.id} from={a.from} durationInFrames={a.to - a.from} layout="none">
            <Audio src={staticFile(a.asset)} startFrom={a.trimStartFrames} volume={(f) => trackGain(a, f)} />
          </Sequence>
        ))}
      </AbsoluteFill>
    </FontsReady.Provider>
  );
};

/** フレーム f（トラック先頭基準）の音量。フェードとダッキングを掛け合わせる。 */
function trackGain(a: PlanAudio, f: number) {
  const len = a.to - a.from;
  let g = a.volume;
  if (a.fadeInFrames > 0) g *= Math.min(1, f / a.fadeInFrames);
  if (a.fadeOutFrames > 0) g *= Math.min(1, (len - f) / a.fadeOutFrames);
  if (a.duck) {
    const abs = a.from + f;
    const r = Math.max(1, a.duck.rampFrames);
    let d = 1;
    for (const [s, e, to] of a.duck.intervals) {
      // 区間の前後 r フレームで直線的に下げる／戻す
      const k = abs < s - r || abs > e + r ? 1 : abs < s ? (s - abs) / r : abs > e ? (abs - e) / r : 0;
      d = Math.min(d, to + (1 - to) * k);
    }
    g *= d;
  }
  return Math.max(0, g);
}

const SceneView: React.FC<{ scene: PlanScene; plan: RenderPlan }> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const a = animStyle(frame, scene.to - scene.from, scene.in, "in");
  return (
    <AbsoluteFill style={{ ...a, backgroundColor: scene.background ?? undefined }}>
      {scene.layers.map((l) => (
        <Sequence key={l.id} from={l.from} durationInFrames={l.to - l.from} layout="none">
          <LayerView layer={l} plan={plan} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Captions: React.FC<{ plan: RenderPlan }> = ({ plan }) => {
  const c = plan.captions!;
  const frame = useCurrentFrame();
  const line = c.lines.find((l) => frame >= l.from && frame < l.to);
  if (!line) return null;
  const lf = frame - line.from;
  const a = merge(animStyle(lf, line.to - line.from, c.in, "in"), animStyle(lf, line.to - line.from, c.out, "out"));
  const { x, y, w, h } = c.box;
  return (
    <div style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, ...a }}>
      {c.backdrop ? <AbsoluteFill style={{ backgroundColor: c.backdrop }} /> : null}
      <TextBlock text={line.text} style={c.style} align={c.align} valign={c.valign} plan={plan} />
    </div>
  );
};

function useFonts(plan: RenderPlan) {
  const [handle] = useState(() => (plan.fonts.length ? delayRender("fonts") : null));
  const [ready, setReady] = useState(handle === null);
  useEffect(() => {
    if (handle === null) return;
    Promise.all(
      plan.fonts.map(async (f) => {
        const face = new FontFace(f.family, `url(${staticFile(f.asset)})`, { weight: f.weight });
        await face.load();
        document.fonts.add(face);
      }),
    )
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle, plan.fonts]);
  return ready;
}

/** 入り・出のアニメーションを CSS に変換する。 */
export function animStyle(frame: number, length: number, a: PlanAnim, dir: "in" | "out"): React.CSSProperties {
  if (a.preset === "none" || a.frames <= 0) return {};
  const t = dir === "in" ? frame / a.frames : (length - frame) / a.frames;
  if (t >= 1) return {};
  const p = Easing.bezier(...a.bezier)(Math.max(0, t));
  switch (a.preset) {
    case "fade":
      return { opacity: p };
    case "rise":
      return { opacity: p, transform: `translateY(${(1 - p) * 6}%)` };
    case "drop":
      return { opacity: p, transform: `translateY(${-(1 - p) * 6}%)` };
    case "scale":
      return { opacity: p, transform: `scale(${0.92 + 0.08 * p})` };
    case "blur":
      return { opacity: p, filter: `blur(${(1 - p) * 12}px)` };
    case "wipe-left":
      return { clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` };
    case "wipe-right":
      return { clipPath: `inset(0 0 0 ${(1 - p) * 100}%)` };
  }
}

export const merge = (a: React.CSSProperties, b: React.CSSProperties): React.CSSProperties => ({
  ...a,
  ...b,
  opacity: (a.opacity === undefined ? 1 : Number(a.opacity)) * (b.opacity === undefined ? 1 : Number(b.opacity)),
  transform: [a.transform, b.transform].filter(Boolean).join(" ") || undefined,
  filter: [a.filter, b.filter].filter(Boolean).join(" ") || undefined,
});

const LayerView: React.FC<{ layer: PlanLayer; plan: RenderPlan }> = ({ layer, plan }) => {
  const frame = useCurrentFrame();
  const length = layer.to - layer.from;
  const anim = merge(animStyle(frame, length, layer.in, "in"), animStyle(frame, length, layer.out, "out"));
  const { x, y, w, h } = layer.box;
  const style: React.CSSProperties = {
    position: "absolute",
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    width: `${w * 100}%`,
    height: `${h * 100}%`,
    ...anim,
    opacity: layer.opacity * (anim.opacity === undefined ? 1 : Number(anim.opacity)),
  };
  return <div style={style}>{renderContent(layer, plan, frame)}</div>;
};

const fill = (fit: string): React.CSSProperties => ({ width: "100%", height: "100%", objectFit: fit as React.CSSProperties["objectFit"] });

function renderContent(layer: PlanLayer, plan: RenderPlan, frame: number): React.ReactNode {
  switch (layer.type) {
    case "solid":
      return <AbsoluteFill style={{ backgroundColor: layer.color }} />;
    case "image":
      return <Img src={staticFile(layer.asset)} style={fill(layer.fit)} />;
    case "video":
      return <OffthreadVideo src={staticFile(layer.asset)} startFrom={layer.trimStartFrames} volume={layer.volume} style={fill(layer.fit)} />;
    case "plate": {
      const i = Math.min(frame, layer.frameCount - 1) + 1;
      return <Img src={staticFile(`${layer.asset}/${String(i).padStart(4, "0")}.png`)} style={fill(layer.fit)} />;
    }
    case "screen":
      return <Screen layer={layer} frame={frame} />;
    case "text":
      return <TextBlock text={layer.text} style={layer.style} align={layer.align} valign={layer.valign} plan={plan} />;
    case "lyrics": {
      const line = layer.lines.find((l) => frame >= l.from && frame < l.to);
      if (!line) return null;
      const lf = frame - line.from;
      const a = merge(animStyle(lf, line.to - line.from, layer.in, "in"), animStyle(lf, line.to - line.from, layer.out, "out"));
      return (
        <div style={{ ...a, width: "100%", height: "100%", position: "absolute" }}>
          <TextBlock text={line.text} style={layer.style} align={layer.align} valign={layer.valign} plan={plan} />
        </div>
      );
    }
  }
}

/**
 * 各行（明示改行単位）が枠の幅に収まるまで文字サイズを縮める倍率。拡大はしない。
 * フォント読み込み後に1回だけ測るので、どのフレームでも同じ値になる（決定論的）。
 */
function useFitScale(text: string, style: PlanTextStyle, pad: number) {
  const ready = useContext(FontsReady);
  const probe = useRef<HTMLSpanElement | null>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    if (!ready || !probe.current) return;
    const host = probe.current.parentElement!;
    const available = host.clientWidth - pad * 2;
    let widest = 0;
    for (const line of text.split("\n")) {
      probe.current.textContent = line;
      widest = Math.max(widest, probe.current.getBoundingClientRect().width);
    }
    setScale(widest > available && widest > 0 ? Math.floor((available / widest) * 1000) / 1000 : 1);
  }, [ready, text, style, pad]);
  // 計測用の不可視 span（元サイズで1行描いて幅を測る）
  const probeEl = (
    <span
      ref={probe}
      aria-hidden
      style={{
        position: "absolute",
        visibility: "hidden",
        whiteSpace: "pre",
        fontFamily: style.family,
        fontWeight: style.weight,
        fontSize: style.sizePx,
        letterSpacing: `${style.tracking}em`,
        fontFeatureSettings: '"palt"',
      }}
    />
  );
  return { scale, probeEl };
}

export const TextBlock: React.FC<{ text: string; style: PlanTextStyle; align: string; valign: string; plan: RenderPlan }> = ({
  text,
  style,
  align,
  valign,
  plan,
}) => {
  const pad = Math.round(plan.safeArea * Math.min(plan.output.width, plan.output.height));
  const { scale, probeEl } = useFitScale(text, style, pad);
  return (
    <AbsoluteFill
      style={{
        padding: pad,
        display: "flex",
        flexDirection: "column",
        justifyContent: valign === "top" ? "flex-start" : valign === "bottom" ? "flex-end" : "center",
        textAlign: align as React.CSSProperties["textAlign"],
      }}
    >
      <div
        style={{
          fontFamily: style.family,
          fontWeight: style.weight,
          fontSize: style.sizePx * scale,
          lineHeight: style.lineHeight,
          letterSpacing: `${style.tracking}em`,
          color: style.color,
          textShadow: style.shadow,
          whiteSpace: "pre-wrap",
          wordBreak: "keep-all",
          overflowWrap: "anywhere",
          fontFeatureSettings: '"palt"',
        }}
      >
        {text}
      </div>
      {probeEl}
    </AbsoluteFill>
  );
};

