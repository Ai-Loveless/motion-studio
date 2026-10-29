// コンポジションは "Spec" の1つだけ。尺・解像度・fps はすべて inputProps の RenderPlan から決まる。
import React from "react";
import { Composition } from "remotion";
import type { RenderPlan } from "../spec/plan";
import { SpecVideo } from "./SpecVideo";

const EMPTY: RenderPlan = {
  specId: "empty",
  variant: null,
  output: { id: "16x9", width: 1920, height: 1080, codec: "h264" },
  fps: 30,
  durationInFrames: 30,
  safeArea: 0.06,
  audio: [],
  scenes: [],
  captions: null,
  provisional: [],
  fonts: [],
  layers: [],
  assets: {},
  plates: [],
  jizura: [],
  qc: { targetLufs: -14, maxTruePeak: -1, hasAudio: false },
};

export const Root: React.FC = () => (
  <Composition
    id="Spec"
    component={SpecVideo}
    defaultProps={{ plan: EMPTY }}
    calculateMetadata={({ props }) => ({
      width: props.plan.output.width,
      height: props.plan.output.height,
      fps: props.plan.fps,
      durationInFrames: props.plan.durationInFrames,
    })}
  />
);
