---
name: motion-studio
description: ブランド統一されたモーショングラフィック（タイトル、歌詞ショート、ティザー、告知カード、SNS 縦横動画、歌い手ごとの量産、Blender 3D 素材の合成）を Spec JSON から書き出す。「モーショングラフィック」「テロップ/歌詞動画」「告知動画」「縦横で書き出し」「Remotion」「Blender でレンダーして合成」「ブランドに合わせた動画」などの依頼で使う。AI 動画生成そのもの（Higgsfield）には使わず、その生成結果への合成に使う。
---

# motion-studio

本体: `C:\Users\babys\motion-studio`（README.md と AGENTS.md が正本。作業前に AGENTS.md を読む）。

## 手順

1. 置き場所を決める。対象プロジェクト内の `motion/<name>.spec.json`（曲なら `Documents/ab-loveless/songs/<曲>/motion/`）
2. `ms new <path> --template <title-card|lyric-short|variant-cards> --brand <id>` で雛形を作る（`ms brands` で一覧）
3. Spec を書く。時刻は曲に合わせるなら `{ "bar": n }` / `{ "beat": n }`、色・書体は brand トークン
4. `ms validate <spec>` → `ms still <spec> --at <秒> --output <id>` で要所を見て直す
5. `ms render <spec>` → `*.qc.json` と `*.stills/` を確認。FAIL は直す、WARN は報告

`ms` が PATH に無ければ `npm --prefix C:\Users\babys\motion-studio run ms -- <args>`。

## 何を使うか

- 歌詞・文字PV → `jizura` レイヤー（JIZURA エンジン。`seed` で構成が変わる。文字演出を自前で作り込まない）
- サイトやアプリの紹介・チュートリアル → `ms capture` ＋ `screen` レイヤー ＋ `scenes`（ナレーションは 1行1ファイル）
- 立体的な動き・派手なアクション（文字が飛ぶ、砕ける、カメラがすり抜ける・切り返す・揺れる）→ `scene3d` レイヤー（three.js。README の「3D 空間」。見本 `examples/scene3d-patterns.spec.json`）
- 光や質感まで作り込む 3D → `plate` レイヤー（Blender）
- タイトル・クレジット・告知カード → `text` レイヤー、量産は `variants`

## 動きの型（text などの in / out と、拍）

見本: `examples/motion-patterns.spec.json`（全型の一覧。`ms still --at 0.8` で途中の形）、`examples/beat-hit.spec.json`（拍と山場）。詳しい表は README の「動きの型」。

- 入り・抜け: `fade` `rise` `drop` `slide-left` `slide-right` `scale` `pop` `blur` `wipe-left` `wipe-right` `flicker`、文字専用の `track` `mask-up` `mask-down`
- 1文字ずつ: `"by": "char"` と `"stagger"`（text / lyrics）
- 拍の脈動: `"pulse": { "scale": 0.035 }`。暗幕に `"pulse": { "opacity": 0.35 }` で、拍ごとに映像が明るくなる
- 山場のフラッシュ: 白の `solid` を1拍だけ置いて `out: fade`（opacity 0.5 以下、繰り返さない）
- 選び方の目安: 静かな区間は `fade` / `track` / `mask-up`、山場は `pop` や `scale` を1か所だけ。1本の中で使う型は3種類までに抑える
- MV の歌詞パートを 3D で → scene3d の `kind: "lyrics"`（`lrc` + `lrcStart`）と `camera.follow`。数行で「歌い出しで文字が叩きつけられ、行を砕きながら次の行へ飛び込む」が組める。実例 `songs/headphone-girl/motion/bridge-3d.spec.json`（in: slam 1文字ずつ、out: shatter、follow.shake、最後の間奏の頭に shake + フラッシュ）。拍の位置は切り出し前に2区間で測り、小節の頭から切り出して `beatOffset` を 0 にする
- 1曲を通すときは全編を同じ型にしない。区間ごとに scene3d レイヤーを分け、`camera.follow.path`（dive / fall / orbit）と `cut`、in / out の型を変える。曲の流れ（静→動、暗→明）に合わせ、最大の山は1か所。実例 `songs/out-of-the-dark/motion/lyric-3d-v2.spec.json`
- scene3d の組み方の目安: 山場に `slam` + `camera.shake` + フラッシュを同じ時刻に置く。サビの間は小節ごとに `cut` でカメラを切り返す。区間の終わりは `shatter` で砕き、次の文字へカメラをすり抜けさせる。確認は時間順の still を並べて行う（1枚では動きがわからない）
- 短いタイトルを `jizura` で出さない（文字の並びと色がブランドから外れる。2026-11-17 に確認）

## してはいけないこと

- ピクセル・フレーム・拍の計算をプロンプト内でしない（`ms plan` を見る）
- brand の新設・値の確定、Theme/Style/Hero Moment の確定、外部送信はユーザー承認なしにしない
- 全尺レンダーを試行錯誤の手段にしない（still で詰める）
