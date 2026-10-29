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
- **layers**（描画順）: `solid` / `image` / `video` / `text` / `lyrics` / `plate`（Blender）
- **box**: 正規化矩形 0..1（mv-previs-tool の `NormalizedRect` と同じ規約）
- **in / out**: `fade` `rise` `drop` `scale` `blur` `wipe-left` `wipe-right`。イージングは brand トークン
- **outputs**: `"9x16"` `"16x9"` `"1x1"` `"4x5"` か `{id,width,height,codec}`。文字サイズは短辺比なので、同じ spec で全比率を出せる。枠からはみ出す行は自動で縮小
- **variants**: `${name}` を差し替えて量産（歌い手ごとのカード等）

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
