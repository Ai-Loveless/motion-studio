---
name: telop-motion
description: 動画のテロップ・歌詞の「入り方・止め方・抜け方・組み方・つなぎ」を設計して指定するための技法辞書と手順。「テロップの入り方」「この歌詞はどう出す？」「サビはもっと派手に」「ふわっと出して」「縦書きで」「文字の動きを変えたい」「雰囲気をしっとりに」といった依頼や、文字PVのカットごとの演出を決める場面で使う。JIZURA の全部品（レイアウト 184・入り 125・止め 52・抜け 109 ほか）を名前で引いて、motion-studio の spec に書く。文字PVを最初から作る全体の手順は lyric-pv Skill、カメラや照明など実写・生成映像の撮り方は cinematic-techniques Skill。
---

# telop-motion — テロップの技法を選んで指定する

文字の演出は JIZURA のエンジンが描く。この Skill は「どの部品を、どの行に、なぜ当てるか」を決めて spec に書くためのもの。
部品の一覧は `references/catalog.md`（自動生成、約 960 行）。**全部は読まず、名前やタグで検索して使う。**

## 1. テロップの構造

歌詞の 1 行は、いくつかの **カット** に分かれる。1 カットは次の部品の組み合わせでできている。

| 部品 | spec の key | 決めること | 例 |
|---|---|---|---|
| レイアウト | `layout` | 文字の組み方・置き方 | `center` 中央、`vcols` 縦書き、`huge` 画面突き抜け |
| 入り | `enter` | 登場のしかた | `blur` ブラー、`type` タイプ、`wipe` ワイプ、`pop` ポップ、`drop` 落下、`zoom` ズーム、`slice` スライス、`cut` カット（動きなし） |
| 止め | `hold` | 表示中の動き | `still` 静止、`drift` ドリフト |
| 抜け | `exit` | 退場のしかた | `drift` 霧散、`blur` ブラー退場、`wipe` ワイプ退場、`fall` 崩落、`cut` |
| 装飾 | `decor` | 添える図形・線・数字（複数可） | カタログ参照 |
| 文字の加工 | `treat` | 縁取り・下線・発光など | `none`、`underline`、`glow` |
| 背景グラフィック | `bg` | 行の後ろの絵 | `none` 無地 |
| カメラ | `cam` | カット中の寄り・引き・パン | `push` ゆっくり寄る |
| つなぎ | `trans` | 前のカットからの切り替わり | カタログ参照 |

指定しなかった部品は、seed とスタイル・雰囲気から自動で選ばれる。**全部を指定しない。** 決めたい所だけ決める。

## 2. 指定のしかた（jizura レイヤー）

```json
{ "id": "lyrics", "type": "jizura", "lrc": "../lyrics.lrc", "seed": 82, "style": "noir",
  "mood": "calm",
  "rules": [
    { "range": [60, 84], "use": { "enter": "zoom", "cuts": 4 } },
    { "match": "消えない", "use": { "layout": "huge", "enter": "slice", "exit": "fall" } }
  ],
  "options": { "fx": { "motion": 0.5, "glitch": 0.2 }, "extra": true } }
```

| 手段 | 効き方 | 使いどころ |
|---|---|---|
| `mood` | 動きの強さ・グリッチ量などを雰囲気の値にし、**その雰囲気に合う部品だけ** に絞る | 全体の方向を決める。最初に決める |
| `rules[].range` | その時刻の範囲（親基準の秒、拍・小節も可）で始まる行に `use` を当てる | 「サビの間は」「2 番は」 |
| `rules[].match` | その文字列を含む行に `use` を当てる | 「この一言だけ」 |
| `use.cuts` / `use.single` | その行を何カットに割るか／1 カットで見せるか | 畳みかけたい・じっくり見せたい |
| `options.fx` | 全体のつまみ（下の表） | 雰囲気の微調整 |
| `options` のスイッチ | 部品の範囲を広げる | 下の表 |
| 歌詞の記法 | `/` でカットの切れ目、`*語*` で強調、行末 `!` でフラッシュと揺れ | 行の中の区切りとキメ |

- 後ろの rule が前の rule を上書きする
- 部品名を間違えるとエラーで止まる（黙って無視されない）。当てはまる行のない rule もエラー
- `rules` で名指しした部品は、スイッチがオフでも使える

### 全体のつまみ（options.fx、0〜1）

| key | 意味 | 既定 |
|---|---|---|
| `motion` | 動きの強さ | 0.7 |
| `glitch` | グリッチの量 | 0.55 |
| `chroma` | 色ズレ | 0.7 |
| `decor` | 装飾の量 | 0.5 |
| `density` | カットの細かさ | 0.55 |
| `texture` | 質感 | 0.6 |
| `bgSwitch` | 背景が切り替わる頻度 | 0.35 |
| `flash` | フラッシュ（true/false） | true |
| `koma` | コマ打ち。12 = 2 コマ打ち、8 = 3 コマ打ち、0 = なめらか | 12 |
| `hideNo` / `hideTime` | 飾りの `No.01` や時刻を出さない | false |

### スイッチ（options 直下）

| key | 意味 | 既定 |
|---|---|---|
| `extra` | あとから追加された部品・スタイルも使う | false |
| `wa` | 和風の部品 | true |
| `typo` | 文字PV系（線・数字・字組みで見せる） | true |
| `kinetic` | キネティック（語ごとに動く） | true |
| `horror` | ホラー | false |
| `unify` | 統一感（繰り返しの行を同じ見せ方にする、など） | false |
| `typeset` | 文字整列（かなの字間、0.2 秒早く出す、など） | false |

### 雰囲気（mood）

| key | 名前 | 動き | グリッチ | 定番の入り | 定番の抜け |
|---|---|---|---|---|---|
| `calm` | しっとり | 0.3–0.55 | 0.05–0.25 | blur, type, wipe, assemble | blur, drift, wipe, shrink |
| `editorial` | エディトリアル | 0.4–0.65 | 0.1–0.3 | type, blur, wipe, assemble | blur, drift, wipe |
| `emotional` | エモーショナル | 0.55–0.85 | 0.3–0.6 | assemble, blur, zoom, wipe, slice | drift, explode, fall, blur |
| `graphic` | グラフィック | 0.5–0.8 | 0.2–0.5 | wipe, slice, stretch, zoom | wipe, slice, stretch |
| `pop` | ポップ | 0.7–1 | 0.1–0.35 | pop, drop, spin, stretch, zoom | scatter, shrink, stretch, blur |
| `glitch` | グリッチ | 0.6–0.9 | 0.75–1 | slice, scramble, assemble, flicker, zoom, stretch | glitch, slice, explode, fall |

`horror`（ホラー）は `options.horror: true` が要る。全部の値はカタログの「雰囲気」表にある。

## 3. 部品の探し方

`references/catalog.md` は 1 行 1 部品の表（key・日本語名・合う雰囲気のタグ・要るスイッチ）。

- 日本語の言い回しから探す: 「落ちる」「回る」「タイプ」「縦」などで検索する
- 雰囲気から探す: 入りの節でタグ `calm` を含む行を拾う
- **同じ key が別の部品グループにもある**（`blur` は入りにも抜けにもある）。どの節の行かを必ず見る
- 見つけた key が思った動きかは名前だけでは分からない。**必ず短い区間で描いて確かめる**（下の 5.）

JIZURA の版を上げたら `ms jizura-catalog --out <この Skill の references>` で作り直す。

## 4. 設計の目安

好みが固まったら、この節を書き換える。今は一般的な出発点。

- **先に全体、あとで例外。** `mood` とスタイルで 8 割決め、`rules` は「ここだけは」という所に絞る。rule だらけにすると、自動構成の持ち味（毎カット違う）が消える
- **緩急はセクションで付ける。** 例: A メロは `single` や少ない `cuts` で読ませる／サビは `cuts` を増やして畳みかける／間奏明けの 1 行目は入りを目立たせる
- **読める時間を確保する。** 1 カットは短くても 0.5 秒前後は止める。長い行を多カットにしすぎると読めない
- **キメは 1 行に 1 か所。** `*強調*` や行末 `!` を全行に付けると効かなくなる
- **入りは歌い出しに合わせる。** 行の時刻（LRC）が歌い出し。早めに出したいときは `options.typeset: true`（0.2 秒早く出る）
- **同じ歌詞の繰り返し**（サビ 1 とサビ 3）を同じ見せ方にしたいなら `options.unify: true`

## 5. 確かめ方

1. **短い区間で試す。** 10〜25 秒の別 spec を作り、その区間の歌詞だけ `lines` に書く（全尺は 3 分の曲で 15 分かかる）
2. 書き出したら `C:\Users\babys\motion-studio\.ms\cache\jizura\<key>\cuts.json` を見る。カットごとに実際に選ばれた `layout / enter / hold / exit / treat / cam / trans` が入っている。rule が当たったかはここで分かる
3. 動きは静止画では分からない。動画をユーザーに見せて決めてもらう（Style は Decision Lock）
4. 気に入ったカットの部品名は、`cuts.json` から拾って `rules` に書けば固定できる

実例: `C:\Users\babys\Documents\ab-loveless\songs\headphone-girl\motion\technique-test.spec.json`

## してはいけないこと

- カタログを見ずに部品名を推測で書く（似た名前が多い。無い名前はエラーになるが、別の部品に当たる誤りは防げない）
- 全行に rule を書く
- 確かめずに「ふわっと出るようにしました」と報告する（`cuts.json` と動画で確認してから）
- 書き出し中のキャッシュフォルダへ `cd` したままにする
