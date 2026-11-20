# AI_CONTEXT — motion-studio

## 目的
ブランド統一されたモーショングラフィックを Spec 駆動・決定論的に量産する共通基盤。決定論的な処理はプログラム、判断は AI Agent、Decision Lock は人。

## 現在地（2026-09-29）
- Phase 0（2D パイプライン）実装・検証済み
  - Spec/Brand スキーマ（zod → JSON Schema）、plan コンパイラ、Remotion 描画、CLI `ms`、QC、入力ハッシュによる再レンダー省略
  - song_manifest.json 連携（音源・BPM・区間・SHA-256 照合）
  - variants による量産
  - brand: `ab-loveless`（仮置き draft）、`the-guest-vocals`（サイトから転記 draft）
- 検証: typecheck OK / vitest 9件 PASS / examples/headphone-girl-ed を 9x16・16x9 で書き出し QC PASS（loudness は WARN -10.8 LUFS、配信用音源そのままのため）/ variant-cards テンプレート 4本 QC PASS / 2回目の実行は全スキップ

- 2026-09-29 Phase 1（Blender plate）検証済み: Blender 4.5.10 LTS ポータブル版（~/tools、公式 zip SHA-256 一致。winget の MSI は UAC 待ちで進まず中止）。examples/blender-plate を 2 variant × 2 比率で書き出し QC PASS、透過合成・variant の色差し替え・比率別解像度（1920x864 / 1080x1536）を stills で確認。script 変更時は plate だけ再レンダー、2回目は全スキップ

- 2026-10-01 Phase 2（紹介動画向け）実装・検証済み: scenes（ナレーション長から尺を自動決定、シーン間フェード）、1行1ファイルのナレーション→テロップ自動分割、複数音声トラック＋ダッキング＋シーン単位の bgm/audio、screen レイヤー（camera/cursor/callouts）、ms capture（Playwright＋Remotion 付属 Chrome、静止画＋regions、範囲外の領域は切り落とし）。vitest 17件 PASS、既存 examples 再書き出し QC PASS
- the-guest-vocals 紹介動画: ~/the-guest-vocals/motion/（STORYBOARD.md 叩き台 v0・未承認、capture.json、intro.spec.json）。アニマティック 52s QC PASS。音声を窓ごとに実測: BGM -21.5dB→VO区間 -30.1dB、S3 は -91dB（無音）、仮音源3本が意図した時刻で切り替わることを零交差数で確認

- 2026-10-04 JIZURA 連携（ユーザー決定「素材を作る道具として」）: `jizura` レイヤー＋事前レンダー工程 `src/pipeline/jizura.ts`。JIZURA v0.10.1 を commit fc16bfe4 固定で ~/tools/JIZURA に clone、エンジン（src/*.js 結合）を Remotion 付属 Chrome で動かし透過連番を書き出す。ヘッドホンガール ED 区間で 16:9・9:16 を書き出し QC PASS、stills で透過合成と拍合わせ（82BPM、小節頭 2.93s）を確認。vitest 19件 PASS
  - 既知: テスト spec は JIZURA の構成 11.7s に対し尺 10s で末尾が切れる（警告あり）。歌詞の行と時刻は仮（サビ 4 行を小節頭に置いただけ。実際の歌い出し位置とは未照合）

- 2026-10-04 全尺の文字PV: `ms align`（セクション時刻つき歌詞＋「2mix − inst」のボーカル → LRC。音量の谷で行頭を検出）、jizura レイヤーの `lrc` / `snap`、JIZURA レンダーの中断再開（完成の印は cuts.json。Windows でフォルダ改名が EBUSY になるため改名は廃止）。ヘッドホンガール全尺（182s, 5460f）を `songs/headphone-girl/motion/lyric-video.spec.json` から書き出し。vitest 23件 PASS
  - lyrics.lrc は draft。検算: サビ1→サビ3 が 84.88s = 29 小節 @82BPM。verse2 の 6 行は手で補正・耳での確認待ち
  - 拍合わせは切ってある（snap: false）。beatOffset が未確定のため

- 2026-10-05 Skill 化: `skills/lyric-pv`（文字PVの手順）、`skills/telop-motion`（テロップ技法の辞書と指定のしかた。`references/catalog.md` は `ms jizura-catalog` の自動生成、860 部品）。実体は `motion-studio\skills\`、ユーザー側の Skill フォルダからはジャンクション（2026-10-05 ユーザー選択「実体はプロジェクト、反映は即時」。ユーザー側・プロジェクト側とも `.claude` 配下の skills への書き込みは settings の deny ルールで禁止されているので、実体をそこに置くと編集できない）。ナレッジは `docs/knowledge/lyric-pv-jizura.md`
  - 追加機能: jizura レイヤーの `rules`（match / range → use）、`mood` の実装（それまでは項目だけで効いていなかった）、部品名・スタイル名の検証、`ms jizura-catalog`。technique-test.spec.json で rules が cuts.json に反映されることを確認。vitest 26件 PASS
  - telop-motion の「設計の目安」は一般論の出発点。ユーザーの好みが決まったら書き換える

- 2026-10-05 **重要な前提の判明**: ab-Loveless の MV には別の本線がある。リポジトリ `ai-loveless/-`（ブランチ `claude/amazing-euler-yjl4i8`）の `lyric-motion/`、Skill `lyric-motion-mv`（`.claude/skills/`、references に knowledge.md と style-catalog.md）、claude.ai のプロジェクト「モーショングラフィック」。Claude Code クラウドで動かし、SenseVoice で文字単位に同期、独自エンジン（HTML/Canvas/WebGL）で描く。ヘッドホンガールは 2026-10-03〜04 にそちらで合格済み
  - 確定している好み: 文字単位の同期／常時出る飾り（帯・拍カウンター・セクション名）なし／絵が判読できなくなる加工なし／同じ構図を続けない
  - motion-studio の JIZURA ルートは文字だけの別ルートという位置づけに変更（行・カット単位の同期。`skills/lyric-pv` 冒頭に明記）
  - ユーザーの意向: Skill は claude.ai のそのプロジェクトで育てる。プロジェクト向けに書き直した `telop-motion`、カスタム指示の改訂案、ナレッジ追記案を `handoff/claude-project/` に用意（**未配置**。Chrome 拡張が接続できず、claude.ai 側は読めていない・書けていない）

- 2026-10-29 `ms location`（写真1枚 → Blender ブロックアウト）: `LocationSpec`（schema.ts）、`blender/ms_location.py`（カメラ・部屋の推定、物体の逆投影、CAM_Match＋背景画像、overlay.png、GLB）、`blender/ms_previs_shot.py`（plate 用。人物代役＋等速ドリー、camera.json）。リポジトリ `ai-loveless/-` の exp01 を移植し、教室写真で exp01 と数値一致（物体・カメラ行列の差 0、当てはめ誤差 RMS 3.22px）。`ms render examples/location/classroom-previs.spec.json` で 720x480・5秒 QC PASS
  - 注釈（画素座標）は手入力。対象は「奥の壁＋左の壁」が写る室内写真のみ

## 未完了・ブロッカー
- claude.ai プロジェクトへの配置（Skill のアップロード、カスタム指示の貼り替え、ナレッジ追記）はユーザー作業待ち。リポジトリ `ai-loveless/-` の `.claude/skills/` への反映も未実施（push は要承認）
- lyric-motion と motion-studio はつながっていない（timing.json を motion-studio で読めない）
- 技法の見本（部品ごとの短い動画や一覧画像）は未作成。名前だけでは動きが分からない
- JIZURA: スタイル・seed・歌詞の時刻はユーザー決定待ち。JIZURA の配色を brand の色に合わせる（options.colors）のは未着手
- the-guest-vocals 動画: 台本・見せ場・BGM・9:16 要否・読み手がユーザー決定待ち → その後ナレーション収録（vo/s2〜s7.wav）→ 本番音源（歌い手 12 本）→ 本番書き出し
- 字幕の和文書体: サイトの Zen Kaku はサブセットで字不足のため Noto Sans JP で代替中
- brand 2件とも未承認（ユーザー決定待ち）
- mv-previs-tool の project.json → spec 変換アダプタは、同ツールの C-1R 完了後に検討
- 共有 Skill（skills/ の 3 つ）の Codex 配布は codex-claude-sync の manifest 追加が必要（未実施・要承認）
- 2026-11-16 Skill 追加: `skills/video-blueprint`（動画制作の上位の設計図。ルート選択・工程順・still での確認・QC・停止条件・承認。references に Chat 用の設計図 chat-blueprint.md とプレビズの土台 previs-skeleton.html）。ユーザー承認済み。**ユーザー側 Skill フォルダへのジャンクションは未作成**（権限で拒否。ユーザー作業待ち）。実制作での検証は未実施。claude.ai プロジェクトへの Chat 用指示の貼り付けもユーザー作業待ち
- 2026-11-16 video-blueprint の初回実地：ゼツヤク配信中告知 15秒（D:\UserData\Downloads\MLK2026\motion\zetsuyaku-streaming15.*）。QC PASS。見つかった不足（テンポは2区間で測る、山場から逆算した切り出し、焼き込み文字のある素材、トゥルーピーク超過は WARN でも直す、ms still の一時失敗、見た目の引き継ぎ時の工程3）を SKILL.md に反映。ゼツヤクのテンポは 97.0 BPM（前回の 95.2 は測り違い）。taste-skill-experiment\video-blueprint の控えは更新していない（正本はこちら）
- 2026-11-17 動きの型を追加（ユーザー依頼「文字の動きと拍」）: in/out に `pop` `slide-left` `slide-right` `flicker` `track` `mask-up` `mask-down`、1文字送り `by: "char"` + `stagger`、レイヤー共通の `pulse`（拍の脈動）。計算は `src/remotion/motion.ts`（純関数。tests/motion.test.ts）。見本は examples/motion-patterns・beat-hit。文字幅の自動縮小が scale 中に狂う不具合も修正（useFitScale）。既存の告知（zetsuyaku-streaming15）の still 4枚は変更前と画素一致。**未コミット**。通しの動画での確認は未実施（still のみ）。次の候補: 図形レイヤー、映像の動き、構成テンプレート（ユーザー未決定）
- 2026-11-17 `scene3d` レイヤーを追加（ユーザー依頼「MV 用にもっと立体的・派手に」→「3Dレイヤーを作る」）: three.js（依存追加 three@0.172.0）。文字は1文字ずつテクスチャの板＋三角形の破片、厚みは板の重ね。カメラはキー補間・cut・shake・拍の push。text の型は fly / slam / drop / spin / shatter / fade（by: char 可）。points / grid で奥行きを見せる。計算は `src/remotion/motion3d.ts`（tests/motion3d.test.ts）、描画は `src/remotion/Scene3D.tsx`。scene3d を含む plan だけ `gl: "angle"` で書き出す（render.ts）。fov は 16:9 の縦画角で、縦長では横の見える幅を保つ。見本 examples/scene3d-patterns、試作 D:\UserData\Downloads\MLK2026\motion\zetsuyaku-3d15.spec.json。**未コミット**。MV 本線（lyric-motion）には未組み込み。見た目（Style）はユーザー未承認の試作
- 2026-11-20 scene3d の方向をユーザー承認（「この方向で進める」。見た目＝黒地・白の立体文字・クリームの点と格子）。MV 用に scene3d へ `kind: "lyrics"`（LRC / lines を行ごとに奥へ並べる。和文の折り返しは `src/spec/lyrics3d.ts`）と `camera.follow`（歌い出しに着き、次の行へ飛ぶキーを自動生成）を追加。次の行の入りはカメラが飛び立ってから、砕けている間は厚みの裏板を消す。実例: Documents/ab-loveless/songs/headphone-girl/motion/bridge-3d.spec.json（Bridge 1:21.183 から 17.56 秒。82 BPM、1:24.11 と 1:35.82 が小節の頭＝実測）。ゼツヤクは時刻つき歌詞が無いため headphone-girl で試作。**未コミット**。lyric-motion 本線へは未組み込み
