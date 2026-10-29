---
name: lyric-pv
description: 曲の文字PV（リリックビデオ／リリックモーション）を、歌詞と音源から全尺で書き出す手順。「文字PVを作って」「リリックビデオ」「歌詞動画」「歌詞にタイミングを付けて」「LRC を作って」「JIZURA で」といった依頼や、ab-Loveless の曲で歌詞を映像にする場面で使う。歌詞の時刻合わせ（ms align）→ JIZURA での構成 → motion-studio での合成・QC までを扱う。AI 動画生成（Higgsfield）や、歌詞を使わないティザー・告知には使わない（後者は motion-studio Skill）。
---

# lyric-pv — 歌詞と音源から文字PVを作る

道具は `C:\Users\babys\motion-studio`（`ms` コマンド）と JIZURA（`~/tools/JIZURA`）。
なぜこの手順なのか・過去に踏んだ落とし穴は `C:\Users\babys\motion-studio\docs\knowledge\lyric-pv-jizura.md` にある。迷ったら読む。

## 先に知っておくこと：本線は別にある

ab-Loveless の MV の本線は **lyric-motion**（リポジトリ `ai-loveless/-`、Skill `lyric-motion-mv`、claude.ai の「モーショングラフィック」プロジェクト）。画像を 2.5D で動かし、**歌詞を文字単位で歌に同期**する。ヘッドホンガールはそちらで合格済み。

この Skill（JIZURA ルート）は、**画像を使わない文字だけの動画**を手早く作る別ルート。同期は行・カット単位なので、本番の歌詞テロップの代わりにはならない。ユーザーがこのルートを指定したとき、または案出し・告知用のときに使う。

そちらで確定しているユーザーの好みは、このルートでも守る:
- 画面に常時出る飾りを入れない → `options.fx` に `"hud": "off", "hideNo": true, "hideTime": true`
- 文字や絵が判読できなくなる加工を避ける
- 同じ見せ方を長く続けない

## 0. 始める前に揃えるもの

| 必要なもの | 無いとき |
|---|---|
| 歌詞（セクション見出し＋開始〜終了の時刻つき） | ユーザーに頼む。時刻は 1 秒単位でよい |
| 2mix の音源 | 曲の ledger（`Documents\ab-loveless\songs\<曲>\song_manifest.json`）を見る |
| **同じ長さ・同じ頭出しのインスト**（またはボーカルだけの wav） | 無ければ行ごとの時刻は自動で作れない。ユーザーに LRC か手入力を頼む |

`ms doctor` で jizura / ffmpeg / remotion が出ることを確認する。
音源は ledger の SHA-256 と一致するか確かめる（`ms validate` が照合する）。ファイルが移動されていたら、ハッシュ一致を確認してから manifest のパスを直し、DECISIONS.md に書く。

## 1. 歌詞を置く

曲フォルダに `lyrics_sections.txt` を作る。ユーザーの文面をそのまま保存する（言い回しを直さない）。

```
intro　0:00〜0:24

Verse　0:25〜0:36
1行目
2行目
```

歌詞のないセクションは間奏になる。

## 2. 行ごとの時刻を作る（ms align）

```bash
ms align lyrics_sections.txt --mix <2mix.wav> --inst <inst.wav> --out lyrics.lrc --title <曲名> --artist <名義>
```

出力の各行に「谷 NdB」「無音明け」「要確認」が出る。**ここで必ず検算する。自分は音を聴けないので、数字で裏を取る。**

1. **同じ歌詞のセクション同士**（サビ1とサビ3など）の間隔が、小節の整数倍か。小節の長さは `240 / BPM` 秒
2. **短い行が続く箇所**（3〜5 文字の行が並ぶ所）は自動では外しやすい。前半と後半が同じ節回しなら、等間隔でずれた谷の組を探して LRC を手で直す
3. 直した行・自信のない行は、**どこを・なぜ**を DECISIONS.md に書き、ユーザーへの報告でも名指しする

LRC の状態は draft。ユーザーが聴いて確認するまで「確定」と書かない。

## 3. Spec を書く

曲フォルダの `motion/lyric-video.spec.json`:

```json
{
  "version": 1, "id": "<曲>-lyric-video", "brand": "ab-loveless",
  "song": { "manifest": "../song_manifest.json", "track": "master_audio" },
  "timing": { "duration": <曲の秒数> },
  "outputs": ["16x9"],
  "layers": [
    { "id": "bg", "type": "solid", "color": "$night" },
    { "id": "lyrics", "type": "jizura", "lrc": "../lyrics.lrc", "seed": 1, "style": "noir",
      "snap": false, "options": { "title": "<曲名>", "artist": "<名義>" } }
  ]
}
```

- 行ごと・セクションごとの演出（入り方、組み方、雰囲気）を決めるときは **telop-motion Skill** を使う（`mood` と `rules`）
- `snap` は、拍の頭の位置（`timing.beatOffset`）を確認できるまで `false`
- スタイル・seed・配色は **ユーザーが決める**（Style は Decision Lock）。仮の値で進めるときは仮だと明示する

## 4. 先に短く見せ、それから全尺

全尺は 3 分の曲で 15 分ほどかかる。**方向が決まる前に全尺を回さない。**

1. サビなど 10 秒前後の区間で試す: `song.segment`（ledger に区間があれば）か、`timing.duration` を短くした別 spec
2. スタイルや seed を比べたいときは、短い区間で複数パターンを書き出して並べる
3. 方向が決まってから全尺を `ms render`。10 分を超えるのでバックグラウンドで実行する。中断しても続きから再開する

## 5. 確認して渡す

- QC が PASS であること。WARN は理由を添えて報告する
- `.ms/cache/jizura/<key>/cuts.json` でカットの開始が LRC の時刻どおりか確認する
- 曲の頭・各セクション・間奏・曲の終わりを静止画で見る（イントロと間奏に曲名が出ているか、末尾が切れていないか）
- 渡すときは必ず言う: 時刻は耳での確認が必要なこと、怪しい行はどこか、仮の値は何か
- 30MB を超える動画はリモートに届かないので、保存場所を書く

## してはいけないこと

- 文字の演出を `text` / `lyrics` レイヤーで作り込む（JIZURA に任せる）
- 検算せずに LRC を「合っている」と報告する
- **書き出し中のキャッシュフォルダへ `cd` したままにする**（Windows でフォルダがロックされ、書き出しが失敗する）
- JIZURA の版を勝手に上げる（同じ seed でも絵が変わる。上げる前にユーザーに確認）
- ユーザーの歌詞の表記を直す
