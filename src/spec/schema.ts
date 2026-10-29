// Scene Spec と Brand の形の正本。ここ以外で形を書かない（JSON Schema は `ms schema` で生成）。
import { z } from "zod";

// ---- 共通 ----------------------------------------------------------------

/** 時刻。秒の数値、または拍・小節（timing.bpm が必要）。 */
export const Time = z.union([
  z.number().min(0),
  z.object({ beat: z.number().min(0) }).strict(),
  z.object({ bar: z.number().min(0) }).strict(),
]);

/** 色。"#rrggbb(aa)" か、brand トークン参照 "$name"。 */
export const Color = z.string().regex(/^(#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?|\$[a-zA-Z][\w-]*)$/);

/** 正規化矩形（0..1、左上原点）。mv-previs-tool の NormalizedRect と同じ規約。 */
export const Box = z
  .object({ x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive() })
  .strict();

export const Anim = z
  .object({
    preset: z.enum(["none", "fade", "rise", "drop", "scale", "wipe-left", "wipe-right", "blur"]),
    dur: Time.optional(),
    ease: z.string().optional(), // brand.motion.easing のキー
  })
  .strict();

const LayerBase = {
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  start: Time.optional(),
  end: Time.optional(),
  box: Box.optional(),
  opacity: z.number().min(0).max(1).optional(),
  in: Anim.optional(),
  out: Anim.optional(),
};

const Fit = z.enum(["cover", "contain", "fill"]);

/**
 * 画面キャプチャ上の注目点。`ms capture` が書く regions の名前か、画像内の正規化矩形。
 * margin は注目領域の周りに残す余白（領域の短辺に対する比）。
 */
export const Focus = z.union([
  z.string(),
  z.object({ region: z.string(), margin: z.number().min(0).default(0.35) }).strict(),
  Box,
]);

const ScreenKey = z.object({ t: Time, focus: Focus, ease: z.string().optional() }).strict();
const CursorKey = z
  .object({ t: Time, at: Focus, click: z.boolean().default(false), ease: z.string().optional() })
  .strict();
const Callout = z
  .object({
    region: Focus,
    start: Time.optional(),
    end: Time.optional(),
    label: z.string().optional(),
    color: Color.optional(),
  })
  .strict();

export const Layer = z.discriminatedUnion("type", [
  z.object({ ...LayerBase, type: z.literal("solid"), color: Color }).strict(),
  z.object({ ...LayerBase, type: z.literal("image"), src: z.string(), fit: Fit.default("cover") }).strict(),
  z
    .object({
      ...LayerBase,
      type: z.literal("video"),
      src: z.string(),
      fit: Fit.default("cover"),
      trimStart: z.number().min(0).default(0),
      volume: z.number().min(0).max(1).default(0),
    })
    .strict(),
  z
    .object({
      ...LayerBase,
      type: z.literal("text"),
      text: z.string(),
      style: z.string().default("title"), // brand.type のキー
      color: Color.optional(),
      align: z.enum(["left", "center", "right"]).default("center"),
      valign: z.enum(["top", "center", "bottom"]).default("center"),
    })
    .strict(),
  z
    .object({
      ...LayerBase,
      type: z.literal("lyrics"),
      lines: z.array(z.object({ t: Time, end: Time.optional(), text: z.string() }).strict()).min(1),
      style: z.string().default("lyric"),
      color: Color.optional(),
      align: z.enum(["left", "center", "right"]).default("center"),
      valign: z.enum(["top", "center", "bottom"]).default("bottom"),
    })
    .strict(),
  z
    .object({
      ...LayerBase,
      type: z.literal("screen"), // 画面キャプチャ＋カメラ＋疑似カーソル＋強調枠
      src: z.string(), // PNG。同名の .regions.json があれば region 名で注目できる
      camera: z.array(ScreenKey).default([]), // 空なら全体表示
      cursor: z.array(CursorKey).default([]),
      callouts: z.array(Callout).default([]),
      background: Color.optional(), // 画像と枠の比率が違うときの余白色
    })
    .strict(),
  z
    .object({
      ...LayerBase,
      type: z.literal("jizura"), // JIZURA（文字PV自動構成エンジン）で事前レンダーする歌詞モーション
      /** 歌詞。t は lyrics レイヤーと同じく親（全体 or シーン）基準。text には JIZURA の記法（/ カット割り、*強調*、行末 !）が使える */
      lines: z.array(z.object({ t: Time, text: z.string().min(1) }).strict()).default([]),
      /** 時刻付き歌詞ファイル（`ms align` の出力など）。時刻は曲の頭から。song の区間指定があればその分ずらし、レイヤーの範囲外の行は落とす */
      lrc: z.string().optional(),
      seed: z.number().int().default(1), // 同じ seed なら同じ構成
      snap: z.boolean().default(true), // カットの切れ目を拍（timing.bpm / beatOffset）に寄せる。拍の位置が未確認なら false
      style: z.string().optional(), // JIZURA のスタイル名（noir / paper / hud …）
      /** 雰囲気（glitch / calm / pop / graphic / editorial / emotional / horror）。動きの強さと、選ばれる部品の範囲が変わる */
      mood: z.string().optional(),
      /**
       * 技法の指定。match（歌詞に含まれる文字列）か range（親基準の時刻の範囲）に当たる行へ use を適用する。
       * 後ろの rule が前を上書きする。部品名は `ms jizura-catalog` の一覧にあるもの（無い名前はエラー）
       */
      rules: z
        .array(
          z
            .object({
              match: z.string().min(1).optional(),
              range: z.tuple([Time, Time]).optional(),
              use: z
                .object({
                  layout: z.string().optional(),
                  enter: z.string().optional(),
                  hold: z.string().optional(),
                  exit: z.string().optional(),
                  decor: z.array(z.string()).optional(),
                  treat: z.string().optional(),
                  bg: z.string().optional(),
                  cam: z.string().optional(),
                  trans: z.string().optional(),
                  cuts: z.number().int().min(1).max(12).optional(), // この行を何カットに分けるか
                  single: z.boolean().optional(), // 1 カットで見せる
                })
                .strict(),
            })
            .strict()
            .refine((r) => Boolean(r.match) !== Boolean(r.range), { message: "match か range のどちらか一方を指定してください" }),
        )
        .default([]),
      transparent: z.boolean().default(true), // true: 文字と演出だけ（背景は下のレイヤー）
      /** JIZURA の project にそのまま重ねる設定（fx, extra, wa, typo, kinetic, horror, colors, fonts など） */
      options: z.record(z.string(), z.unknown()).default({}),
      fit: Fit.default("contain"),
    })
    .strict(),
  z
    .object({
      ...LayerBase,
      type: z.literal("plate"), // Blender で事前レンダーする 3D 素材
      blend: z.string(),
      script: z.string().optional(), // .blend 内で追加実行する Python
      params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
      transparent: z.boolean().default(true),
      fit: Fit.default("cover"),
    })
    .strict(),
]);

export const OutputPreset = z.enum(["9x16", "16x9", "1x1", "4x5"]);
export const Output = z.union([
  OutputPreset,
  z
    .object({
      id: z.string(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      codec: z.enum(["h264", "prores"]).default("h264"),
    })
    .strict(),
]);

export const AudioTrack = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    src: z.string(),
    at: Time.default(0),
    end: Time.optional(),
    trimStart: z.number().min(0).default(0),
    volume: z.number().min(0).max(2).default(1),
    fadeIn: z.number().min(0).default(0), // 秒
    fadeOut: z.number().min(0).default(0),
    duck: z.boolean().default(false),
  })
  .strict();

export const Transition = z
  .object({
    preset: z.enum(["cut", "fade", "wipe-left", "wipe-right", "rise", "blur"]),
    dur: z.number().min(0).default(0.5), // 秒。前のシーンと重なる
    ease: z.string().optional(),
  })
  .strict();

export const Scene = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    /** 省略時: ナレーションの長さ＋前後の余白。ナレーションも無ければエラー */
    duration: Time.optional(),
    /** 最短の尺（ナレーションが短くても画面を見せたいとき） */
    minDuration: z.number().min(0).optional(),
    vo: z
      .object({
        src: z.string().optional(), // 1行1ファイル。未収録なら省略（文字数から仮の尺を見積もる）
        text: z.string(), // テロップ。"／" か改行で表示を分割
        lead: z.number().min(0).default(0.4), // シーン頭からナレーション開始まで
        tail: z.number().min(0).default(0.6), // ナレーション終了からシーン終わりまで
        volume: z.number().min(0).max(2).default(1),
      })
      .strict()
      .optional(),
    /** このシーン内だけで鳴らす音（at / end はシーン先頭基準） */
    audio: z.array(AudioTrack).default([]),
    /** このシーンの間の BGM（duck: true のトラック）の倍率。0 で無音 */
    bgm: z.number().min(0).max(1).optional(),
    transition: Transition.optional(), // このシーンへの入り方（既定: brand の sceneTransition）
    background: Color.optional(),
    layers: z.array(Layer).default([]),
  })
  .strict();

export const SceneSpec = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(1),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    brand: z.string(), // brands/<id>/brand.json、またはパス
    timing: z
      .object({
        fps: z.number().int().positive().optional(), // 省略時 brand.motion.fps
        duration: Time.optional(), // scenes がある場合は省略可（シーンの合計）
        bpm: z.number().positive().optional(),
        beatOffset: z.number().min(0).default(0), // 拍0 の位置（秒）
        beatsPerBar: z.number().int().positive().default(4),
      })
      .strict(),
    /** ab-Loveless の song_manifest.json を参照すると、音源パス・BPM・区間を自動で解決する。 */
    song: z
      .object({
        manifest: z.string(),
        track: z.string().default("master_audio"), // master_audio / piano_version など
        segment: z.string().optional(), // ed_segment など。指定区間を 0 秒起点に切り出す
        prefer: z.enum(["distribution_export", "file"]).default("distribution_export"),
      })
      .strict()
      .optional(),
    /**
     * 音声。旧形式（1本・src/start/volume）も受け付ける。
     * 配列形式: at=タイムライン上の開始、trimStart=素材内の開始秒、duck=ナレーション中は下げる。
     */
    audio: z
      .union([
        z.object({ src: z.string(), start: z.number().min(0).default(0), volume: z.number().min(0).max(1).default(1) }).strict(),
        z.array(AudioTrack),
      ])
      .optional(),
    outputs: z.array(Output).min(1),
    /** シーンを使わない場合のレイヤー（時刻は全体基準） */
    layers: z.array(Layer).default([]),
    /** シーン構成。各シーンのレイヤー時刻はシーン先頭基準。尺はナレーションから自動で決められる */
    scenes: z.array(Scene).default([]),
    /** ナレーションのテロップ（scenes[].vo.text から自動生成） */
    captions: z
      .object({
        style: z.string().default("caption"),
        box: Box.default({ x: 0, y: 0.72, w: 1, h: 0.28 }),
        valign: z.enum(["top", "center", "bottom"]).default("bottom"),
        align: z.enum(["left", "center", "right"]).default("center"),
        color: Color.optional(),
        backdrop: Color.optional(), // テロップ表示中だけ box を塗る（画面キャプチャの上で読みやすくする）
      })
      .strict()
      .optional(),
    /** 全 variant 共通の ${name} 置換値（例: サイトのデータから数えた人数） */
    vars: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
    /** 同じ構成を値だけ差し替えて量産する（例: 歌い手12人分）。文字列中の ${name} を置換。 */
    variants: z
      .array(
        z
          .object({ id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/), vars: z.record(z.string(), z.union([z.string(), z.number()])) })
          .strict(),
      )
      .optional(),
  })
  .strict();

// ---- Brand ---------------------------------------------------------------

export const Brand = z
  .object({
    $schema: z.string().optional(),
    id: z.string(),
    name: z.string(),
    status: z.enum(["draft", "approved"]), // approved はユーザー承認済み（Style は Decision Lock 対象）
    source: z.string().optional(), // トークンの出所
    colors: z.record(z.string(), z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/)),
    fonts: z.array(
      z
        .object({
          family: z.string(),
          weight: z.union([z.number().int(), z.tuple([z.number().int(), z.number().int()])]).default(400), // 可変フォントは [最小, 最大]
          file: z.string(), // brand.json からの相対パス、または絶対パス（.ttf/.otf/.woff2。.ttc はブラウザ非対応）
          sha256: z.string().regex(/^[0-9a-f]{64}$/).optional(),
          note: z.string().optional(),
        })
        .strict(),
    ),
    type: z.record(
      z.string(),
      z
        .object({
          family: z.string(),
          weight: z.number().int().default(400),
          size: z.number().positive(), // 出力の短辺に対する比率（0.05 = 短辺の5%）
          lineHeight: z.number().positive().default(1.3),
          tracking: z.number().default(0), // em
          color: Color.optional(),
          shadow: z.string().optional(),
        })
        .strict(),
    ),
    motion: z
      .object({
        fps: z.number().int().positive().default(30),
        easing: z.record(z.string(), z.tuple([z.number(), z.number(), z.number(), z.number()])), // cubic-bezier
        duration: z.record(z.string(), z.number().positive()), // 秒
        defaultEase: z.string(),
        defaultIn: Anim.optional(),
        defaultOut: Anim.optional(),
      })
      .strict(),
    /** 全文字スタイル共通の予備書体（主書体に無い字を補う。サブセット書体を使うときは必須） */
    fallback: z.string().optional(),
    safeArea: z.number().min(0).max(0.3).default(0.06), // 短辺比の余白
    audio: z
      .object({
        targetLufs: z.number().default(-14),
        maxTruePeak: z.number().default(-1),
        duckTo: z.number().min(0).max(1).default(0.3), // ナレーション中の BGM 倍率
        duckRamp: z.number().min(0).default(0.25), // 秒
      })
      .strict()
      .default({ targetLufs: -14, maxTruePeak: -1, duckTo: 0.3, duckRamp: 0.25 }),
    /** 未収録ナレーションの仮尺の見積もり（1秒あたりの文字数） */
    speechRate: z.number().positive().default(7),
    sceneTransition: Transition.optional(),
    /** 疑似カーソル・強調枠の色 */
    accent: Color.optional(),
  })
  .strict();

export type SceneSpec = z.infer<typeof SceneSpec>;
export type Layer = z.infer<typeof Layer>;
export type Brand = z.infer<typeof Brand>;
export type Time = z.infer<typeof Time>;
export type Anim = z.infer<typeof Anim>;
export type Focus = z.infer<typeof Focus>;
export type Scene = z.infer<typeof Scene>;
export type AudioTrack = z.infer<typeof AudioTrack>;

export const PRESET_SIZES: Record<z.infer<typeof OutputPreset>, [number, number]> = {
  "9x16": [1080, 1920],
  "16x9": [1920, 1080],
  "1x1": [1080, 1080],
  "4x5": [1080, 1350],
};
