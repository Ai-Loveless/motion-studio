// scene3d レイヤーの描画（three.js）。値は RenderPlan と motion3d.ts が決め、ここは描くだけ。
// 文字は1文字ずつキャンバスに描いてテクスチャにし、三角形の破片に分けた板として空間に置く。
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import * as THREE from "three";
import type { PlanItem3D, PlanScene3D } from "../spec/plan";
import { pulseEnv } from "./motion";
import { cameraAt, glyphState, rng, wrap } from "./motion3d";

type TextItem = Extract<PlanItem3D, { kind: "text" }>;
type Stage = { render: (frame: number) => void; dispose: () => void };

const EM_PX = 384; // 文字テクスチャの解像度（1em あたり）
const CELL = 1.3; // 文字の板の高さ（em）。上下のはみ出しを収める
const LAYERS = 14; // 厚みを表す重ね枚数

const FADE_GLSL = `
  uniform vec2 uFade; // x: 薄くなり始める距離, y: 消える距離（x < 0 なら薄くしない）
  float fadeBy(float dist) { return uFade.x < 0.0 ? 1.0 : 1.0 - smoothstep(uFade.x, uFade.y, dist); }
  // カメラのすぐ前（突き抜ける直前）の物は薄くする。大写しの文字や点が画面を覆わないように
  float nearBy(float dist, float lo, float hi) { return smoothstep(lo, hi, dist); }
`;

const GLYPH_VERT = `
  attribute vec3 aCenter;
  attribute vec3 aRand;
  uniform float uShatter;
  varying vec2 vUv;
  varying float vDist;
  vec3 rotateAxis(vec3 v, vec3 axis, float ang) {
    float c = cos(ang); float s = sin(ang);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }
  void main() {
    vUv = uv;
    float p = uShatter;
    vec3 local = position - aCenter;
    vec3 axis = normalize(aRand + vec3(0.001, 0.002, 0.003));
    local = rotateAxis(local, axis, p * (2.0 + 5.0 * abs(aRand.x)));
    vec3 fly = vec3(aRand.x * 1.6, aRand.y * 1.6 + 0.5, aRand.z * 1.2 + 0.9) * p * 1.8;
    vec3 pos = aCenter + local * (1.0 - 0.35 * min(p, 1.0)) + fly + vec3(0.0, -1.2, 0.0) * p * p;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const GLYPH_FRAG = `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uBack; // 厚みのための裏の板なら 1
  uniform float uShatterF;
  varying vec2 vUv;
  varying float vDist;
  ${FADE_GLSL}
  void main() {
    // 砕けている間は裏の板を消す（破片に重ね板の縞が出ないように）
    float back = 1.0 - uBack * clamp(uShatterF * 4.0, 0.0, 1.0);
    float a = texture2D(uMap, vUv).a * uOpacity * fadeBy(vDist) * nearBy(vDist, 1.2, 3.2) * back;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;
const FLAT_VERT = `
  uniform float uSize; // 点の大きさ（ワールド単位 × 画面の高さ係数）。線では使わない
  varying float vDist;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.0, uSize / max(0.1, vDist));
  }
`;
const FLAT_FRAG = (round: boolean) => `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vDist;
  ${FADE_GLSL}
  void main() {
    float a = uOpacity * fadeBy(vDist) * nearBy(vDist, 0.4, 1.6);
    ${round ? "vec2 d = gl_PointCoord - 0.5; a *= 1.0 - smoothstep(0.35, 0.5, length(d));" : ""}
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

function graphemes(line: string): string[] {
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  return Seg ? Array.from(new Seg("ja", { granularity: "grapheme" }).segment(line), (s) => s.segment) : Array.from(line);
}

/** 1文字を白でキャンバスに描く。幅（em）とテクスチャを返す。 */
function glyphTexture(ch: string, item: TextItem) {
  const font = `${item.weight} ${EM_PX}px ${item.family}`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const adv = Math.max(0.05, probe.measureText(ch).width / EM_PX);
  const pad = 0.15; // 左右のはみ出し（斜体・太字）用
  const w = adv + pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * EM_PX);
  canvas.height = Math.ceil(CELL * EM_PX);
  const ctx = canvas.getContext("2d")!;
  ctx.font = font;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  // 和文の字面が板の中央に来る位置（ベースラインは em 枠の下から約 12%）
  ctx.fillText(ch, pad * EM_PX, (CELL / 2 + 0.38) * EM_PX);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return { tex, adv, w };
}

/** 幅 w・高さ CELL の板を三角形の破片に分ける。破片ごとに中心と乱数を持たせる。 */
function shardGeometry(w: number, rand: () => number) {
  const nx = Math.max(2, Math.round(w * 5));
  const ny = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const center: number[] = [];
  const rnd: number[] = [];
  // 格子点を少しずらして、破片の形を不揃いにする
  const px = (i: number, j: number) => {
    const jitter = i > 0 && i < nx && j > 0 && j < ny;
    return [(i + (jitter ? (rand() - 0.5) * 0.6 : 0)) / nx, (j + (jitter ? (rand() - 0.5) * 0.6 : 0)) / ny];
  };
  const grid: number[][][] = [];
  for (let j = 0; j <= ny; j++) {
    grid.push([]);
    for (let i = 0; i <= nx; i++) grid[j].push(px(i, j));
  }
  const tri = (a: number[], b: number[], c: number[]) => {
    const cx = ((a[0] + b[0] + c[0]) / 3 - 0.5) * w;
    const cy = ((a[1] + b[1] + c[1]) / 3 - 0.5) * CELL;
    const r = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
    for (const v of [a, b, c]) {
      pos.push((v[0] - 0.5) * w, (v[1] - 0.5) * CELL, 0);
      uv.push(v[0], v[1]);
      center.push(cx, cy, 0);
      rnd.push(...r);
    }
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
      if (rand() < 0.5) {
        tri(a, b, c);
        tri(a, c, d);
      } else {
        tri(a, b, d);
        tri(b, c, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aCenter", new THREE.Float32BufferAttribute(center, 3));
  g.setAttribute("aRand", new THREE.Float32BufferAttribute(rnd, 3));
  return g;
}

const deg = (d: number) => (d * Math.PI) / 180;
const fadeUniform = (fade: PlanScene3D["fade"]) => new THREE.Vector2(fade ? fade[0] : -1, fade ? fade[1] : 0);

function buildStage(canvas: HTMLCanvasElement, layer: PlanScene3D): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
  renderer.setPixelRatio(1);
  renderer.setSize(layer.pxW, layer.pxH, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(layer.keys[0].fov, layer.pxW / layer.pxH, 0.05, 2000);
  const disposables: { dispose: () => void }[] = [renderer];
  const updaters: ((frame: number) => void)[] = [];
  const fade = fadeUniform(layer.fade);

  layer.items.forEach((item, itemIndex) => {
    const rand = rng(layer.seed * 9973 + itemIndex * 7877 + 11);
    const root = new THREE.Group();
    root.position.set(...item.at);
    scene.add(root);
    const visible = (frame: number) => frame >= item.from && frame < item.to;

    if (item.kind === "text") {
      root.rotation.set(deg(item.rot[0]), deg(item.rot[1]), deg(item.rot[2]), "XYZ");
      const lines = item.text.split("\n").map(graphemes);
      const color = new THREE.Color(item.color);
      type Glyph = { group: THREE.Group; mats: THREE.ShaderMaterial[]; index: number };
      const glyphs: Glyph[] = [];
      let index = 0;
      lines.forEach((gs, li) => {
        const cells = gs.map((ch) => (ch.trim() ? glyphTexture(ch, item) : null));
        const advs = gs.map((ch, i) => (cells[i]?.adv ?? 0.3) + item.tracking);
        const total = advs.reduce((a, b) => a + b, 0) - item.tracking;
        let x = -total / 2;
        const y = ((lines.length - 1) / 2 - li) * item.lineHeight;
        gs.forEach((_, gi) => {
          const cell = cells[gi];
          if (cell) {
            disposables.push(cell.tex);
            const geo = shardGeometry(cell.w, rand);
            disposables.push(geo);
            const group = new THREE.Group();
            group.position.set((x + (advs[gi] - item.tracking) / 2) * item.size, y * item.size, 0);
            group.scale.setScalar(item.size);
            const mats: THREE.ShaderMaterial[] = [];
            const n = item.depth > 0 ? LAYERS : 1;
            for (let k = n - 1; k >= 0; k--) {
              // 奥の層ほど暗くする（k = 0 が表面）
              const shade = k === 0 ? 1 : 0.55 - 0.3 * (k / (n - 1));
              const mat = new THREE.ShaderMaterial({
                vertexShader: GLYPH_VERT,
                fragmentShader: GLYPH_FRAG,
                uniforms: {
                  uMap: { value: cell.tex },
                  uColor: { value: color.clone().multiplyScalar(shade) },
                  uOpacity: { value: 1 },
                  uShatter: { value: 0 },
                  uShatterF: { value: 0 },
                  uBack: { value: k === 0 ? 0 : 1 },
                  uFade: { value: fade },
                },
                transparent: true,
                depthWrite: false,
                side: THREE.DoubleSide,
              });
              disposables.push(mat);
              mats.push(mat);
              const mesh = new THREE.Mesh(geo, mat);
              mesh.position.z = n > 1 ? (-item.depth * k) / (n - 1) / item.size : 0;
              mesh.renderOrder = itemIndex * 100 + (n - k);
              mesh.frustumCulled = false; // 破片は板の外へ飛ぶ
              group.add(mesh);
            }
            root.add(group);
            glyphs.push({ group, mats, index: index++ });
          }
          x += advs[gi];
        });
      });
      const rest = glyphs.map((g) => g.group.position.clone());
      const length = item.to - item.from;
      updaters.push((frame) => {
        root.visible = visible(frame);
        if (!root.visible) return;
        const local = frame - item.from;
        const env = item.pulse ? pulseEnv(item.pulse, local) : 0;
        root.scale.setScalar(1 + (item.pulse?.scale ?? 0) * env);
        const base = item.opacity * (1 - (item.pulse?.opacity ?? 0) * env);
        glyphs.forEach((g, i) => {
          const s = glyphState(item.in, item.out, local, length, g.index, glyphs.length);
          g.group.position.set(rest[i].x + s.offset[0], rest[i].y + s.offset[1], rest[i].z + s.offset[2]);
          g.group.rotation.y = deg(s.rotY);
          g.group.scale.setScalar(item.size * s.scale);
          g.group.visible = s.opacity * base > 0.002;
          for (const m of g.mats) {
            m.uniforms.uOpacity.value = s.opacity * base;
            m.uniforms.uShatter.value = s.shatter;
            m.uniforms.uShatterF.value = s.shatter;
          }
        });
      });
    } else if (item.kind === "points") {
      const basePos = new Float32Array(item.count * 3);
      for (let i = 0; i < item.count; i++) for (let a = 0; a < 3; a++) basePos[i * 3 + a] = (rand() - 0.5) * item.box[a];
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(new Float32Array(basePos), 3);
      geo.setAttribute("position", attr);
      const mat = new THREE.ShaderMaterial({
        vertexShader: FLAT_VERT,
        fragmentShader: FLAT_FRAG(true),
        uniforms: {
          uColor: { value: new THREE.Color(item.color) },
          uOpacity: { value: item.opacity },
          uFade: { value: fade },
          uSize: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      });
      disposables.push(geo, mat);
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = -10;
      root.add(pts);
      updaters.push((frame) => {
        root.visible = visible(frame);
        if (!root.visible) return;
        // ワールド単位の大きさを、距離 1 での画素数に直す
        mat.uniforms.uSize.value = (item.size * layer.pxH) / (2 * Math.tan(deg(camera.fov) / 2));
        const arr = attr.array as Float32Array;
        for (let i = 0; i < item.count; i++) {
          for (let a = 0; a < 3; a++) arr[i * 3 + a] = wrap(basePos[i * 3 + a] + item.driftPerFrame[a] * frame, item.box[a] / 2);
        }
        attr.needsUpdate = true;
      });
    } else if (item.kind === "rain") {
      // 1本 = 線分1つ。上端は下端から length 上、slant だけ横へずらす
      const base = new Float32Array(item.count * 3);
      for (let i = 0; i < item.count; i++) for (let a = 0; a < 3; a++) base[i * 3 + a] = (rand() - 0.5) * item.box[a];
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(new Float32Array(item.count * 6), 3);
      geo.setAttribute("position", attr);
      const mat = new THREE.ShaderMaterial({
        vertexShader: FLAT_VERT,
        fragmentShader: FLAT_FRAG(false),
        uniforms: {
          uColor: { value: new THREE.Color(item.color) },
          uOpacity: { value: item.opacity },
          uFade: { value: fade },
          uSize: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      });
      disposables.push(geo, mat);
      const lines = new THREE.LineSegments(geo, mat);
      lines.frustumCulled = false;
      lines.renderOrder = -15;
      root.add(lines);
      updaters.push((frame) => {
        root.visible = visible(frame);
        if (!root.visible) return;
        const arr = attr.array as Float32Array;
        const fall = item.fallPerFrame * frame;
        for (let i = 0; i < item.count; i++) {
          const y = wrap(base[i * 3 + 1] - fall, item.box[1] / 2);
          const x = wrap(base[i * 3] + item.slant * fall, item.box[0] / 2);
          const z = base[i * 3 + 2];
          arr.set([x, y, z, x - item.slant * item.length, y + item.length, z], i * 6);
        }
        attr.needsUpdate = true;
      });
    } else {
      root.rotation.set(deg(item.rot[0]), deg(item.rot[1]), deg(item.rot[2]), "XYZ");
      const [w, d] = item.size;
      const nx = Math.floor(w / 2 / item.step);
      const nz = Math.floor(d / 2 / item.step);
      const long: number[] = []; // 奥行き方向の線（流しても見た目が変わらない）
      for (let i = -nx; i <= nx; i++) long.push(i * item.step, 0, -d / 2, i * item.step, 0, d / 2);
      const cross: number[] = []; // 横の線（奥行き方向に流す）
      for (let j = -nz; j < nz; j++) cross.push(-w / 2, 0, j * item.step, w / 2, 0, j * item.step);
      const mat = new THREE.ShaderMaterial({
        vertexShader: FLAT_VERT,
        fragmentShader: FLAT_FRAG(false),
        uniforms: {
          uColor: { value: new THREE.Color(item.color) },
          uOpacity: { value: item.opacity },
          uFade: { value: fade },
          uSize: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      });
      const g1 = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(long, 3));
      const g2 = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(cross, 3));
      disposables.push(mat, g1, g2);
      const l1 = new THREE.LineSegments(g1, mat);
      const l2 = new THREE.LineSegments(g2, mat);
      for (const l of [l1, l2]) {
        l.frustumCulled = false;
        l.renderOrder = -20;
        root.add(l);
      }
      updaters.push((frame) => {
        root.visible = visible(frame);
        l2.position.z = wrap(item.driftPerFrame * frame, item.step / 2) + item.step / 2;
      });
    }
  });

  return {
    render: (frame) => {
      const c = cameraAt(layer, frame);
      camera.fov = c.fov;
      camera.position.set(...c.pos);
      camera.up.set(0, 1, 0);
      camera.lookAt(...c.look);
      camera.rotateZ(deg(c.roll));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      for (const u of updaters) u(frame);
      renderer.render(scene, camera);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export const Scene3D: React.FC<{ layer: PlanScene3D; frame: number; fontsReady: boolean }> = ({ layer, frame, fontsReady }) => {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const [built, setBuilt] = useState(false);
  const [handle] = useState(() => delayRender("scene3d"));
  useEffect(() => {
    if (!fontsReady || !canvas.current) return;
    try {
      stage.current = buildStage(canvas.current, layer);
    } catch (e) {
      cancelRender(e);
      return;
    }
    setBuilt(true);
    continueRender(handle);
    return () => {
      stage.current?.dispose();
      stage.current = null;
    };
  }, [fontsReady, layer, handle]);
  // フレームが変わるたびに同期して描く（描き終わってから Remotion が画面を撮る）
  useLayoutEffect(() => {
    if (built) stage.current?.render(frame);
  }, [built, frame]);
  return <canvas ref={canvas} width={layer.pxW} height={layer.pxH} style={{ width: "100%", height: "100%", display: "block" }} />;
};
