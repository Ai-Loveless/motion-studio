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
- 3D → `plate` レイヤー（Blender）
- タイトル・クレジット・告知カード → `text` レイヤー、量産は `variants`

## してはいけないこと

- ピクセル・フレーム・拍の計算をプロンプト内でしない（`ms plan` を見る）
- brand の新設・値の確定、Theme/Style/Hero Moment の確定、外部送信はユーザー承認なしにしない
- 全尺レンダーを試行錯誤の手段にしない（still で詰める）
