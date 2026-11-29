// RenderPlan をそのまま描くだけのコンポーネント。ここで値を決めない（決めるのは plan.ts）。
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  cancelRender,
  continueRender,
  delayRender,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PlanAnim, PlanAudio, PlanLayer, PlanScene, PlanTextStyle, RenderPlan } from "../spec/plan";
import { Screen } from "./Screen";
import { Scene3D } from "./Scene3D";
import { animStyle, isTextLevel, merge, presetStyle, progress, pulseStyle, trackExtra } from "./motion";

export { animStyle, merge };

/** 文字の側で描く入り・抜け（1文字ずつ、行の切り抜き、字間）。frame は表示区間の先頭基準 */
type TextMotion = { frame: number; length: number; in: PlanAnim; out: PlanAnim };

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

/** 枠全体に掛ける入り・抜け。文字の側で描く分（isTextLevel）は text のときだけ除く */
function boxAnim(frame: number, length: number, a: { in: PlanAnim; out: PlanAnim }, text: boolean): React.CSSProperties {
  return merge(
    text && isTextLevel(a.in) ? {} : animStyle(frame, length, a.in, "in"),
    text && isTextLevel(a.out) ? {} : animStyle(frame, length, a.out, "out"),
  );
}

const LayerView: React.FC<{ layer: PlanLayer; plan: RenderPlan }> = ({ layer, plan }) => {
  const frame = useCurrentFrame();
  const fontsReady = useContext(FontsReady);
  const length = layer.to - layer.from;
  // lyrics の入り・抜けは行ごとに掛ける（renderContent 側）
  const anim = merge(layer.type === "lyrics" ? {} : boxAnim(frame, length, layer, layer.type === "text"), pulseStyle(layer.pulse, frame));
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
  return <div style={style}>{renderContent(layer, plan, frame, fontsReady)}</div>;
};

const fill = (fit: string): React.CSSProperties => ({ width: "100%", height: "100%", objectFit: fit as React.CSSProperties["objectFit"] });

function renderContent(layer: PlanLayer, plan: RenderPlan, frame: number, fontsReady: boolean): React.ReactNode {
  switch (layer.type) {
    case "scene3d":
      return <Scene3D layer={layer} frame={frame} fontsReady={fontsReady} />;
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
      return (
        <TextBlock
          text={layer.text}
          style={layer.style}
          align={layer.align}
          valign={layer.valign}
          plan={plan}
          motion={{ frame, length: layer.to - layer.from, in: layer.in, out: layer.out }}
        />
      );
    case "lyrics": {
      const line = layer.lines.find((l) => frame >= l.from && frame < l.to);
      if (!line) return null;
      const lf = frame - line.from;
      const len = line.to - line.from;
      const a = boxAnim(lf, len, layer, true);
      return (
        <div style={{ ...a, width: "100%", height: "100%", position: "absolute" }}>
          <TextBlock
            text={line.text}
            style={layer.style}
            align={layer.align}
            valign={layer.valign}
            plan={plan}
            motion={{ frame: lf, length: len, in: layer.in, out: layer.out }}
          />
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
    // 祖先に scale が掛かっている最中（scale / pop の入りなど）でも、掛かっていないときと同じ幅を得る
    const zoom = host.offsetWidth > 0 ? host.getBoundingClientRect().width / host.offsetWidth || 1 : 1;
    let widest = 0;
    for (const line of text.split("\n")) {
      probe.current.textContent = line;
      widest = Math.max(widest, probe.current.getBoundingClientRect().width / zoom);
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

/** 見た目の1文字（結合文字・絵文字をまとめる）に分ける。 */
function graphemes(line: string): string[] {
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  return Seg ? Array.from(new Seg("ja", { granularity: "grapheme" }).segment(line), (s) => s.segment) : Array.from(line);
}

export const TextBlock: React.FC<{
  text: string;
  style: PlanTextStyle;
  align: string;
  valign: string;
  plan: RenderPlan;
  motion?: TextMotion;
}> = ({ text, style, align, valign, plan, motion }) => {
  const pad = Math.round(plan.safeArea * Math.min(plan.output.width, plan.output.height));
  const { scale, probeEl } = useFitScale(text, style, pad);
  const textLevel = motion && (isTextLevel(motion.in) || isTextLevel(motion.out)) ? motion : null;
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
        {textLevel ? <MovingLines text={text} tracking={style.tracking} motion={textLevel} /> : text}
      </div>
      {probeEl}
    </AbsoluteFill>
  );
};

/**
 * 文字の側で描く入り・抜け。行は明示改行で分け、折り返さない（幅は useFitScale が合わせている）。
 * 1文字ずつのときは空白を数えずに順番を振り、入りも抜けも先頭の文字から順に動かす。
 */
const MovingLines: React.FC<{ text: string; tracking: number; motion: TextMotion }> = ({ text, tracking, motion }) => {
  const { frame, length } = motion;
  const lines = text.split("\n").map(graphemes);
  const total = lines.reduce((n, l) => n + l.filter((g) => g.trim()).length, 0);
  const dirs = (["in", "out"] as const).map((dir) => ({ dir, a: motion[dir], on: isTextLevel(motion[dir]) }));
  // 行全体に掛ける分（1文字ずつでない track / mask）
  const lineStyle = dirs.reduce<React.CSSProperties>(
    (acc, d) => (d.on && d.a.by !== "char" ? merge(acc, presetStyle(d.a, progress(frame, length, d.a, d.dir), "glyph")) : acc),
    {},
  );
  const extra = dirs.reduce((n, d) => (d.on ? n + trackExtra(d.a, progress(frame, length, d.a, d.dir)) : n), 0);
  const perChar = dirs.filter((d) => d.on && d.a.by === "char");
  const delayOf = (d: (typeof dirs)[number], i: number) => (d.dir === "in" ? i : total - 1 - i) * (d.a.staggerFrames ?? 0);
  const glyphStyle = (i: number) =>
    perChar.reduce<React.CSSProperties>((acc, d) => merge(acc, presetStyle(d.a, progress(frame, length, d.a, d.dir, delayOf(d, i)), "glyph")), {});
  // 切り抜きは動いている間だけ（止まった後に文字の端を欠かさない）
  const masked = (first: number, count: number) =>
    dirs.some((d) => {
      if (!d.on || !d.a.preset.startsWith("mask-")) return false;
      if (d.a.by !== "char") return progress(frame, length, d.a, d.dir) < 1;
      const slowest = d.dir === "in" ? first + count - 1 : first; // その行で最後まで動いている文字
      return progress(frame, length, d.a, d.dir, delayOf(d, slowest)) < 1;
    });
  let next = 0;
  return (
    <>
      {lines.map((gs, li) => {
        const first = next;
        const count = gs.filter((g) => g.trim()).length;
        next += count;
        let k = first;
        const body = perChar.length
          ? gs.map((g, gi) => (
              <span key={gi} style={{ display: "inline-block", whiteSpace: "pre", ...(g.trim() ? glyphStyle(k++) : {}) }}>
                {g}
              </span>
            ))
          : gs.join("");
        return (
          <div key={li} style={{ whiteSpace: "pre", letterSpacing: `${tracking + extra}em`, overflow: masked(first, Math.max(1, count)) ? "hidden" : undefined }}>
            <span style={{ display: "inline-block", ...lineStyle }}>{gs.length ? body : "\u00a0"}</span>
          </div>
        );
      })}
    </>
  );
};
