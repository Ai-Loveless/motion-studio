# motion-studio

モーショングラフィックを **Scene Spec（JSON 1ファイル）から決定論的に書き出す** 共通基盤です。
どのプロジェクトからでも、spec ファイルのパスを `ms` に渡すだけで使えます。
使う側のプロジェクトに Remotion を入れる必要はありません。

```
brief ─(AI Agent)→ *.spec.json ─ ms validate → ms render ─→ Blender（plate がある時だけ・キャッシュ）
                         ▲                                   → Remotion → mp4/mov → QC → *.qc.json + stills
                         └───────(AI Agent が stills と qc.json を見て Spec を直す)──────────┘
```

| 担当 | 何をするか |
|---|---|
| **プログラム**（トークン消費ゼロ） | 形の検証、拍→フレーム変換、色・書体・イージングのトークン解決、素材の SHA-256 照合、Blender 事前レンダー、Remotion 書き出し、QC、再レンダー要否の判定 |
| **AI Agent** | brief から Spec を書く・直す、stills を見て見た目を判断する、監査、Skill 化候補の発見 |
| **人間**（Decision Lock） | brand の承認（`status: approved`）、Theme / Style / Hero Moment、外部送信・公開 |

## 使い方

```bash
npm link                      # 初回だけ。以後どこでも `ms` が使える（またはこのディレクトリで npm run ms -- …）
ms doctor                     # ffmpeg / Blender / Remotion の状態
ms new motion/teaser.spec.json --template lyric-short --brand ab-loveless
ms validate motion/teaser.spec.json
ms still motion/teaser.spec.json --at 3 --output 9x16     # 1フレームだけ確認（安い）
ms render motion/teaser.spec.json                          # 全 output × 全 variant、QC 付き
```

出力は spec の隣の `out/<spec id>/[<variant>/]<output>.mp4`。横に `.qc.json`（検証結果）、`.render.json`（キャッシュキー）、`.stills/`（目視用 PNG）が並びます。
入力（spec・brand・素材の中身・描画コード・Remotion 版）が同じなら再レンダーしません。`--force` で強制。

## Scene Spec の要点

型の正本は [src/spec/schema.ts](src/spec/schema.ts)。エディタ補完用に [schema/scene-spec.schema.json](schema/scene-spec.schema.json) を `$schema` に指定できます（`ms schema` で再生成）。

- **時刻**: 秒の数値、`{ "beat": n }`、`{ "bar": n }`。拍は `timing.bpm` か `song` から
- **song**: ab-Loveless の `song_manifest.json` を指すと、音源（既定は配信用 `distribution_export`）・BPM・区間（`ed_segment` 等）を自動解決し、SHA-256 を照合する
- **色**: `"#rrggbb"` か brand トークン `"$night"`
- **layers**（描画順）: `solid` / `image` / `video` / `text` / `lyrics` / `scene3d`（3D 空間）/ `plate`（Blender）
- **box**: 正規化矩形 0..1（mv-previs-tool の `NormalizedRect` と同じ規約）
- **in / out**: 下の「動きの型」を参照。イージングは brand トークン
- **pulse**: 拍に合わせた脈動（どのレイヤーにも付けられる。`timing.bpm` が必要）
- **outputs**: `"9x16"` `"16x9"` `"1x1"` `"4x5"` か `{id,width,height,codec}`。文字サイズは短辺比なので、同じ spec で全比率を出せる。枠からはみ出す行は自動で縮小
- **variants**: `${name}` を差し替えて量産（歌い手ごとのカード等）

## 動きの型（in / out / pulse）

見本は [examples/motion-patterns.spec.json](examples/motion-patterns.spec.json)（全部の型を1画面に並べたもの）と [examples/beat-hit.spec.json](examples/beat-hit.spec.json)（拍と山場の組み合わせ）。`ms still <spec> --at 0.8` で途中の形を見られます。計算は [src/remotion/motion.ts](src/remotion/motion.ts)。

| 型 | 動き | 使えるレイヤー |
|---|---|---|
| `fade` | 不透明度だけ | すべて |
| `rise` / `drop` | 下から／上から少し動いて止まる | すべて |
| `slide-left` / `slide-right` | 右から左へ／左から右へ動いて止まる | すべて |
| `scale` | 少し小さい状態から等倍へ | すべて |
| `pop` | 小さい状態から行き過ぎて戻る（`ease` は使わない） | すべて |
| `blur` | ぼけた状態から | すべて |
| `wipe-left` / `wipe-right` | 左から／右から現れる | すべて |
| `flicker` | 明滅して点く | すべて |
| `track` | 字間が広い状態から詰まる | text / lyrics |
| `mask-up` / `mask-down` | 行の枠で切り抜き、下から／上からせり出す | text / lyrics |

- **1文字ずつ**: `"in": { "preset": "rise", "by": "char", "stagger": 0.05 }`（text / lyrics）。`dur` は1文字あたりの長さ、`stagger` は1文字ごとのずれ（既定 0.04 秒。拍でも書ける）。入りも抜けも先頭の文字から動く。空白は数えない
- **out** は in の逆再生（同じ型で、終わりへ向かって消える）
- **拍の脈動**: `"pulse": { "scale": 0.035 }` で拍ごとに 3.5% 大きくなって戻る。`"pulse": { "opacity": 0.35 }` を暗幕（黒の `solid`）に付けると、拍の瞬間だけ下の映像が明るくなる。`every`（何拍ごとか。4 で小節の頭だけ）、`offset`（最初の拍）、`decay`（戻るまでの長さ。拍の間隔に対する比）
- **山場のフラッシュ**（型ではなく組み方）: 白の `solid` を山場の時刻から1拍だけ置き、`"out": { "preset": "fade", "dur": { "beat": 1 } }`。`opacity` は 0.5 以下、1本の中で繰り返さない（強い点滅は見る人の負担になる）
- 歌詞・文字PV の作り込んだ演出は `jizura` レイヤーを使う。短いタイトルを `jizura` で出すと文字の並びと色がブランドから外れるので、タイトル・告知文は `text` とこの表の型で組む

## 3D 空間（scene3d レイヤー）

three.js で描く 3D 空間。文字を空間に置き、カメラをその中で動かす。背景は透明なので、下に `solid` や `video` を敷ける。見本は [examples/scene3d-patterns.spec.json](examples/scene3d-patterns.spec.json)（型の一覧）と、歌詞を追う実例 `Documents/ab-loveless/songs/headphone-girl/motion/bridge-3d.spec.json`。歌詞の並べ方とカメラの生成は [src/spec/lyrics3d.ts](src/spec/lyrics3d.ts)。計算は [src/remotion/motion3d.ts](src/remotion/motion3d.ts)、描画は [src/remotion/Scene3D.tsx](src/remotion/Scene3D.tsx)。

- **座標**: 右手系・Y が上。既定のカメラは `[0, 0, 10]` から原点を見る。文字の `size` 1 = 1行の高さ 1
- **camera.keys**: `{ t, pos, look, roll, fov, ease }` を時刻順に並べ、間を補間する。`"cut": true` のキーはその時刻に切り替える。同じ時刻に「動きの終点」と「cut」を並べると、「そこまで動いて、切り替える」になる
- **camera.shake**: `{ t, amp, dur }`。衝撃の揺れ（`slam` が止まる時刻に合わせる）
- **camera.pulse**: `{ push }`。拍ごとにカメラを前へ押す
- **fov** は 16:9 での縦の画角。縦長の出力では横の見える幅を保つので、同じ Spec で 9x16 も出せる（文字は横幅に対して同じ大きさになる）
- **items**（`kind`）:
  - `text`: 文字。`at` `rot` `size`、`depth`（厚み）、`in` / `out`、`pulse`
  - `points`: 空間に散らした点。`drift` で流す（カメラへ向けて流すと進んでいる感じになる）
  - `grid`: 床の格子。`drift` で奥行き方向に流す
  - `rain`: 降る線（雨）。`speed`（1秒に落ちる量）、`length`、`slant`（斜め）
  - `lyrics`: 歌詞。`lrc`（＋音を曲の途中から切り出したときは `lrcStart`）か `lines` を渡すと、行ごとに文字を奥へ並べる（左右・上下は `seed` で散らし、`tilt` で左右交互に向ける）。長い行は `maxChars`（和文の文字数）で折り返す（ひらがなの後の漢字など語の切れ目を優先し、英単語の途中・句読点の前では折らない）。`[間奏]` のような行は前の行の終わりとして使う。`in` は歌い出しで入り終わるように前倒しで始まり、`out` は次の行にカメラが着く直前に終わる
- **camera.follow**: `{ "item": "<lyrics の id>" }` でカメラが歌詞を追う。各行の歌い出しに着き（長い行ほど離れて全体を収める）、止まっている間は `drift` だけ前へ進み、`travel` で次の行へ飛ぶ（前の行を突き抜ける）。`side` / `roll` は行ごとに左右交互。`shake` で着いた瞬間に揺らす。次の行の入りは、カメラが飛び立ってから始まる。`keys` とは一緒に使えない
  - `path`: `dive`（既定。奥へ並べて飛び込む）／`fall`（下へ並べて落ちていく）／`orbit`（止まっている間に行の周りを `sweep` 度回り込む。文字は正面向き）
  - `cut: true`: 飛ばずに切り替える。入りの頭で次の行へ切り替え、前の行はそこで抜け終わる（山場の切り返し向け）
- **区間ごとに見せ方を変える**: scene3d レイヤーを区間ごとに置き（`start` / `end`）、それぞれに lyrics（同じ `lrc`、同じ `start` / `end`）と `camera.follow` を持たせる。実例 `songs/out-of-the-dark/motion/lyric-3d-v2.spec.json`（Verse は fall、Pre は dive、サビは slam、Verse 3 は rain、Bridge は orbit、Final は cut）。区間の色は 2D の `solid` / `image` をレイヤーの下に時間で重ねる
- カメラのすぐ前（距離 3 前後より近い）の文字と点は自動で薄くなる（突き抜けるとき画面を覆わない）
- **text の in / out**（`by: "char"` で1文字ずつ）:

| 型 | 入り | 抜け |
|---|---|---|
| `fly` | 奥から飛んでくる | カメラ側へ飛び去る |
| `slam` | カメラ側から叩きつけて、ぴたりと止まる | 逆再生 |
| `drop` | 上から落ちる | 逆再生 |
| `spin` | 縦軸で回りながら現れる | 逆再生 |
| `shatter` | 破片から組み上がる | 砕け散る |
| `fade` | 不透明度だけ | 同じ |

- **fade**（レイヤー）: `[始まり, 消える距離]`。遠くの物を薄くする（すり抜ける構成では、先の文字が早く見えすぎないようにする）
- **seed**: 点の配置・破片の形と飛び方・揺れを決める。同じ seed なら同じ絵
- 文字は1文字ずつテクスチャにした板（厚みは板の重ね）。本物の押し出し形状や光の反射が要るときは `plate`（Blender）を使う
- scene3d を含む Spec だけ GPU 描画（ANGLE）で書き出す。含まない Spec の描画は変わらない

## シーン・ナレーション・音声（チュートリアル／紹介動画向け）

- **scenes**: シーンを並べる。レイヤーの時刻はシーン先頭基準。`transition`（既定は brand の `sceneTransition`）の分だけ前のシーンと重なる
- **scenes[].vo**: ナレーションは **1行1ファイル**（`src`）で録る。シーンの尺は「lead＋音声の長さ＋tail」で自動決定、テロップは `text` を `／` で分けて文字数比で配る。`src` が無ければ文字数から仮尺にし、`provisional` として警告（アニマティック）
- **captions**: ナレーションのテロップ。`backdrop` で表示中だけ下地を塗る
- **audio[]**: 複数トラック。`duck: true` はナレーション中に brand の `audio.duckTo` 倍へ下がる。`scenes[].bgm: 0` でそのシーンだけ BGM を消す
- **scenes[].audio**: シーン内だけの音（例: 声の聴き比べで、同じ曲位置 `trimStart` を保ったまま音源を切り替える）
- **vars**: 全体共通の `${name}` 置換

## 画面キャプチャ（ms capture → screen レイヤー）

```bash
ms capture motion/capture.json      # サイトを台本どおり操作して shots/<id>.png と <id>.regions.json を書く
```

- 録画ではなく **高解像度の静止画＋要素の座標**。文字が潰れず、毎回同じ絵になり、カーソルやズームを正確に後付けできる
- ブラウザは Remotion が取得済みの Chrome を使う（追加ダウンロードなし）。乱数・時刻を固定、アニメーション停止
- `regions` は CSS セレクタ（Playwright 記法可: `li:has-text("…")`）。撮影範囲の外にはみ出す部分は切り落として警告
- **screen レイヤー**: `camera`（注目領域へズーム・パン。枠の縦横比に自動で合わせる）、`cursor`（疑似カーソル、`click` で波紋）、`callouts`（強調枠＋ラベル、周囲を暗く）。キーの `t` はレイヤー先頭基準
- UI の状態違い（選択中の声など）は同じ領域で撮った別ショットを続けて置くと、切り替わったように見える

実例: `~/the-guest-vocals/motion/`（capture.json / intro.spec.json）

## 歌詞モーション（jizura レイヤー）

文字PVの表現は自前で作り込まず、[JIZURA](https://github.com/852wa/JIZURA)（MIT、hakoniwa 氏）のエンジンに任せます。
motion-studio は歌詞の時刻・ブランドの背景やロゴ・音・QC を受け持ち、JIZURA の出力を透過の連番として重ねます。

```json
{ "id": "lyrics", "type": "jizura", "seed": 82, "style": "noir",
  "lines": [ { "t": { "bar": 0 }, "text": "headphone girl/君は今でも" },
             { "t": { "bar": 1 }, "text": "心に空いた*穴*を/塞ぐ様に" } ] }
```

- `lrc` に時刻付き歌詞ファイルを指定すると `lines` の代わりになる（時刻は曲の頭から。song の区間指定があればその分ずらし、範囲外の行は落とす）。`[間奏]` の行は歌詞を出さず、6 秒以上なら `options.title` / `options.artist` を小さく表示
- `snap: false` でカットを拍に寄せない（拍の位置 `timing.beatOffset` が未確認のときはこちら）
- `lines[].t` は lyrics レイヤーと同じく親基準。拍・小節が使え、`timing.bpm`（または song）があればカットも拍に寄る
- `text` は JIZURA の記法（`/` カット割り、`*強調*`、行末 `!`）
- **`seed` を変えると別の構成**になる。同じ seed・歌詞・時刻・JIZURA の版なら同じ絵で、キャッシュされる（`.ms/cache/jizura/<key>/`、選ばれた部品は同じ場所の `cuts.json`）
- **`mood`**（calm / editorial / emotional / graphic / pop / glitch / horror）で、動きの強さと選ばれる部品の範囲が変わる（JIZURA の「おまかせ」と同じ考え方を乱数なしで適用）
- **`rules`** で技法を当てる。`match`（歌詞に含まれる文字列）か `range`（時刻の範囲）で行を選び、`use` に `layout / enter / hold / exit / decor / treat / bg / cam / trans / cuts / single` を書く。無い部品名・当たる行のない rule はエラー
- 部品の一覧は `ms jizura-catalog --out <dir>`（catalog.md / catalog.json）。選び方は Skill `telop-motion`
- 実際に選ばれた部品は `.ms/cache/jizura/<key>/cuts.json` で確認できる
- `options` に JIZURA の project 設定を渡せる（`fx` `extra` `wa` `typo` `kinetic` `horror` `colors` `fonts` など）
- 画面比は枠にいちばん近い JIZURA の比率（16:9 / 9:16 / 4:3 / 3:4 / 1:1 / 4:5 / 21:9）を選ぶ
- 置き場所は `~/tools/JIZURA`（コミット固定で clone。別の場所なら `JIZURA_PATH`）。`ms doctor` に版が出る
- 書体は JIZURA が Google Fonts から読み込むので、**初回レンダーにはネット接続が必要**
- JIZURA 側の構成がレイヤーより長いと末尾が切れる（警告が出る）。尺を延ばすか行を減らす

- 長尺は時間がかかる（1080p で約 7 フレーム/秒。3 分の曲で 12 分ほど）。中断しても続きから再開する

### 歌詞の時刻を作る（ms align）

```bash
ms align lyrics_sections.txt --mix 2mix.wav --inst inst.wav --out lyrics.lrc --title 曲名 --artist 名義
```

- 入力は「`Verse　0:25〜0:36`」のようなセクション見出し＋歌詞行のテキスト（歌詞のないセクションは間奏）
- ボーカルは **2mix − インスト**（同じ長さ・同じ頭出しの書き出し）で取り出す。ボーカルだけの wav があれば `--vocal`
- 行頭は「音量の谷」から選ぶ（残響や重ね録りで無音にならないボーカルでも拾えるよう、前後の山との差で測る）。出力に谷の深さが出るので、浅い行（`← 要確認`）は耳で確かめる
- **短い行が続く箇所は自動では不安定**。同じ歌詞のセクション同士の間隔が小節の整数倍になっているかで検算し、怪しい行は LRC を手で直す

実例: `~/Documents/ab-loveless/songs/headphone-girl/`（lyrics_sections.txt → lyrics.lrc → motion/lyric-video.spec.json）

## 写真からロケーションを作る（ms location → plate）

```bash
ms location examples/location/classroom.location.json   # → out/classroom/location.blend / location.json / location.glb / overlay.png
ms render examples/location/classroom-previs.spec.json  # plate レイヤーで location.blend を撮る（5秒・720x480）
```

- 入力は写真1枚と注釈（`*.location.json`、型は `LocationSpec`）。注釈には画像固有の数値だけを書く：35mm判換算の焦点距離（EXIF）、天井高などの仮定、構造線の画素点（奥の壁・左の壁と天井/床の境界）、奥行き方向に平行な線分（机の端など）、物体の画素座標と置き方（`method`）
- 解析・組み立ては [blender/ms_location.py](blender/ms_location.py) が Blender 内で行う（追加の依存なし）。カメラの高さ・向きと部屋の寸法を最小二乗で推定し、物体を面へ逆投影して箱にする。照合用カメラ `CAM_Match` に元画像が背景として敷かれる
- **`overlay.png` で線が元画像に重なっているかを確認してから**ショットに進む。ずれは location.json の `camera.fit`（構造線の再投影誤差）にも出る
- ショットは spec の `plate` レイヤーで書く。`script` に [blender/ms_previs_shot.py](blender/ms_previs_shot.py)、`params` に人物代役の位置（`personX` `personY`）、ドリー距離（`dolly`、負で後退）、`holdIn` / `move`（秒）。1ショット1ムーブ・等速。plate のキャッシュに `camera.json`（全フレームのカメラと、人物の画面内サイズの開始→終了）が書かれる
- 現状は「奥の壁＋左の壁」が写っている室内写真が対象。主点は画像中心、レンズ歪みなしと仮定。写っていない面は作らない
- 例の画像は権利が不明なため含めない（出典は注釈ファイルの `source`）

## Brand

`brands/<id>/brand.json`。色・書体（ファイル＋SHA-256）・文字スタイル・モーション（イージング／尺／既定の入り・出）・セーフエリア・音量基準。
**現在の2つはどちらも `draft`** です。the-guest-vocals はサイト実装から転記、ab-loveless は仮置き。承認されたら `approved` にします。

## プロジェクト別の使い方

| 使う場所 | 用途 | つなぎ方 |
|---|---|---|
| ab-Loveless 曲制作（`Documents/ab-loveless/songs/<曲>/`） | ティザー、歌詞ショート、ED 告知、SNS 縦横 | 曲フォルダに `motion/*.spec.json`。`song.manifest` で ledger を直接参照 |
| the-guest-vocals | 歌い手ごとの告知カード（12人分）、聴き比べ告知 | `variants` で1 spec から量産。brand `the-guest-vocals` |
| mv-previs-tool | プリビズ結果のアニマティック書き出し | 将来 `project.json` → spec の変換アダプタ（D-038 の C-1R 完了後に検討。今は触らない） |
| lyric-motion | Higgsfield 生成クリップへの歌詞・タイトル合成 | 生成 mp4 を `video` レイヤーに置き、`lyrics` を重ねる |
| headphone-girl | 参考実装（Python 版の同じ考え方） | 移行不要。QC 項目はここから継承 |
| Blender ヒーロー等 | 3D 素材 | `plate` レイヤー。`.blend` を指定すると連番を事前レンダーしキャッシュ |

## Blender

`plate` レイヤーを使うときだけ必要です。PATH、`BLENDER_PATH`、`C:/Program Files/Blender Foundation/*`、`~/tools/blender-*`（ポータブル版）の順で探します（`ms doctor` で確認）。
このマシンでは **Blender 4.5.10 LTS のポータブル版**を `~/tools/blender-4.5.10-windows-x64/` に置いています（公式 zip、SHA-256 照合済み）。
[blender/ms_plate.py](blender/ms_plate.py) が解像度・fps・尺・透過を設定し、`params` をシーンのカスタムプロパティ `ms_<name>` と、任意の `script` のグローバル変数 `params` として渡します。
plate の解像度は「出力解像度 × box」で決まり、variant・出力比率ごとに別キャッシュになります（`.ms/cache/plates/`）。キャッシュキーは .blend・script・ms_plate.py の中身、params、解像度、fps、尺、Blender 版。
動作例: [examples/blender-plate.spec.json](examples/blender-plate.spec.json)（シーンは [examples/blender/make_demo_blend.py](examples/blender/make_demo_blend.py) で再生成できる）。

## 注意

- Remotion は個人・3人以下の会社なら無料、それ以外は有償ライセンスが必要です（remotion.dev/license）
- `.ttc` はブラウザで読めないので brand のフォントには使えません（`.ttf/.otf/.woff2`）
- ラウドネスが目標から外れても QC は警告止まりです（短尺告知は曲本体と基準が違うため、判断は人）
