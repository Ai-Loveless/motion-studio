# JIZURA 部品カタログ（自動生成）

- JIZURA 0.10.1@fc16bfe43ea4+7c53606d
- `ms jizura-catalog` で再生成する。手で編集しない
- 「要」は、おまかせで選ばれるのに必要なスイッチ（`options` に `{"extra": true}` など）。`rules` で名指しすればスイッチなしでも使える
- タグは合う雰囲気: glitch / calm / pop / graphic / editorial / emotional / horror

## スタイル（27）

| key | 名前 | 説明 | 要 |
|---|---|---|---|
| `noir` | ノワール・クロマ | 黒地・白文字・シアン/琥珀の色ズレ |  |
| `crimson` | クリムゾン・シグナル | 深紅地・白と黒の二段組み・データ破損 |  |
| `caution` | コーション | 黄色地・赤と青のアクセント・計器UI |  |
| `magenta` | ポップ・マゼンタ | ショッキングピンク×白・太丸ゴシック・引き出し線 |  |
| `paper` | ペーパー・インク | 紙の質感・藍とマゼンタ・明朝の残像 |  |
| `hud` | ダークHUD | 炭色地・細線フレーム・橙の差し色・日食 |  |
| `mint` | ミント・ターミナル | 黒×青緑×ライム・ラベル貼り・スリットスキャン |  |
| `specimen` | スペシメン | 墨色地・明朝・辞書の注釈と引き出し線 |  |
| `transit` | トランジット | オリーブ×黄色・矢印と標識・網点 |  |
| `blueprint` | ブループリント | 鮮青×白×黒・図形コラージュ・斜め帯 |  |
| `rouge` | ルージュ・グラデ | 明るいグレー地・赤のグラデーション・カプセル |  |
| `mono` | モノ・RGB | 灰色の空間・白い明朝・強いRGB分離・座標の円 |  |
| `hrRuin` | 廃墟 | 褪せた緑灰色・錆の赤・明朝の残響 | horror |
| `hrNightRec` | 深夜の録画 | 真っ黒な画面・監視映像の白と赤・砂嵐 | horror |
| `hrCurse` | 呪いの手紙 | 黄ばんだ便箋・褪せた墨・暗い赤の書き込み | horror |
| `sakura` | サクラ | 淡い桜色・深い梅紫・夜桜・丸文字と明朝 | wa |
| `ocean` | 深海 | 濃紺の深海・シアンの発光・泡と細いゴシック | extra |
| `sunset` | 夕焼けグラデ | 橙から菫へのグラデーション・太い明朝・逆光 | extra |
| `forest` | 森の手帖 | 苔と生成り・樹皮の茶・鉛筆の手書き文字 | extra |
| `vapor` | ヴェイパー | 薄紫とパステルのピンク/水色・明朝・VHSのにじみ | extra |
| `newsprint` | 新聞 | 灰色の更紙・墨と赤・見出し明朝・CMYの版ズレと網点 | extra |
| `synth80` | シンセ80s | 黒地にネオンのマゼンタ/シアン・立体文字・走査線 | extra |
| `kraft` | クラフト紙 | クラフト紙と生成り・スタンプの朱と藍・マステ | extra |
| `candy` | キャンディ | ミント/いちご/レモン/ぶどうのパステル・丸く弾む文字 | extra |
| `acid` | アシッド | 黒×酸性グリーン×マゼンタ・荒い書体と壊れた画面 | extra |
| `sumi` | 墨と朱 | 和紙の生成り・墨の筆文字・朱の落款 | wa |
| `gold` | 金夜 | 漆黒と金箔・象牙の明朝・きらめく光 | extra |

## 雰囲気（mood）

| key | 名前 | 動き | グリッチ | 色ズレ | 装飾 | 細かさ | 要 |
|---|---|---|---|---|---|---|---|
| `glitch` | グリッチ | 0.6–0.9 | 0.75–1 | 0.75–1 | 0.3–0.6 | 0.6–0.9 |  |
| `calm` | しっとり | 0.3–0.55 | 0.05–0.25 | 0.2–0.5 | 0.2–0.5 | 0.25–0.45 |  |
| `pop` | ポップ | 0.7–1 | 0.1–0.35 | 0.3–0.6 | 0.6–1 | 0.5–0.8 |  |
| `graphic` | グラフィック | 0.5–0.8 | 0.2–0.5 | 0.4–0.7 | 0.7–1 | 0.5–0.8 |  |
| `editorial` | エディトリアル | 0.4–0.65 | 0.1–0.3 | 0.2–0.45 | 0.4–0.7 | 0.35–0.6 |  |
| `emotional` | エモーショナル | 0.55–0.85 | 0.3–0.6 | 0.5–0.85 | 0.3–0.6 | 0.4–0.7 |  |
| `horror` | ホラー | 0.35–0.65 | 0.3–0.7 | 0.2–0.5 | 0.3–0.6 | 0.3–0.55 | horror |
| `chaos` | 全部入り | 0.5–1 | 0.3–1 | 0.4–1 | 0.4–1 | 0.45–0.9 |  |

## レイアウト（文字の組み方） — `layout`（184）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `center` | 中央 | glitch calm pop editorial emotional horror |  |
| `mixed` | 大小ミックス | calm pop editorial emotional |  |
| `vcols` | 縦書き | glitch calm editorial emotional horror |  |
| `marquee` | 流れる帯 | glitch graphic |  |
| `tile` | 敷き詰め | glitch graphic |  |
| `scatter` | 散らし | glitch pop |  |
| `ring` | 円環 | pop |  |
| `wave` | 波の軌跡 | pop |  |
| `huge` | 画面突き抜け | glitch pop graphic emotional horror |  |
| `labels` | ラベル貼り | pop graphic |  |
| `condensed` | 縦長圧縮 | glitch graphic emotional |  |
| `gloss` | 注釈 | calm editorial |  |
| `type` | タイプ | calm editorial horror |  |
| `diag` | 斜め帯 | pop graphic |  |
| `circle` | 円窓 | calm graphic editorial emotional |  |
| `stack` | 残像スタック | glitch calm editorial emotional horror |  |
| `pill` | カプセル | pop graphic |  |
| `hrFlashlight` | 懐中電灯 | horror emotional | horror |
| `hrDoorGap` | 扉の隙間 | horror editorial | horror |
| `hrWallScrawl` | 壁の落書き | horror glitch | horror |
| `hrCctv` | 監視モニター | horror glitch editorial | horror |
| `hrOuija` | 降霊盤 | horror | horror |
| `hrMissing` | 尋ね人 | horror editorial | horror |
| `hrWrongOne` | 一字だけ違う | horror editorial calm | horror |
| `hrRisingDark` | 闇から這い出る | horror emotional | horror |
| `hrRedacted` | 黒塗り文書 | horror editorial | horror |
| `hrStaticTv` | 砂嵐のテレビ | horror glitch | horror |
| `hrSpiritPhoto` | 心霊写真 | horror emotional | horror |
| `hrWrongShadow` | 影が違う | horror emotional graphic | horror |
| `knSlamStack` | 積み上げ | pop graphic | kinetic |
| `knQuarterTurn` | 直角ターン | pop graphic editorial | kinetic |
| `knSwapCenter` | 入れ替わり | pop graphic glitch | kinetic |
| `knZoomDive` | 文字へ潜る | pop emotional graphic | kinetic |
| `knFlowSnap` | 流れて整列 | graphic pop editorial | kinetic |
| `knSeesaw` | シーソー | pop graphic | kinetic |
| `knTypeSlam` | タイプ→スラム | pop graphic editorial | kinetic |
| `knRhythmCuts` | 語のカット割り | pop graphic glitch | kinetic |
| `knPathRide` | ループ軌道 | pop graphic | kinetic |
| `knGearWords` | 歯車 | pop graphic | kinetic |
| `knCollide` | 正面衝突 | pop graphic glitch | kinetic |
| `knTumble` | 箱転がし | pop graphic | kinetic |
| `knReflow` | 縦から横へ | editorial graphic emotional | kinetic |
| `knPadGrid` | パッド | pop graphic glitch | kinetic |
| `lowerThird` | 下部テロップ | editorial calm emotional |  |
| `corners` | 対角配置 | graphic editorial calm |  |
| `staircase` | 階段 | graphic pop editorial |  |
| `zigzag` | ジグザグ | pop graphic |  |
| `arcTop` | 虹の弧 | pop emotional graphic |  |
| `spiral` | 螺旋 | emotional graphic calm |  |
| `gridCells` | 升目 | graphic editorial pop |  |
| `dropCap` | 大きな頭文字 | editorial emotional calm |  |
| `justified` | 版面 | editorial calm emotional |  |
| `frameBox` | 額縁 | editorial calm graphic |  |
| `bubble` | 吹き出し | pop emotional |  |
| `subtitleBar` | 字幕帯 | emotional calm editorial |  |
| `ticker` | ティッカー | pop glitch graphic |  |
| `splitScreen` | 二分割 | graphic pop editorial |  |
| `mirror` | 鏡像 | calm emotional graphic |  |
| `sideways` | 縦倒し | editorial graphic pop |  |
| `edgeFrame` | 外周 | graphic editorial glitch |  |
| `perspective` | 奥行き | graphic emotional glitch |  |
| `hanko` | 落款 | calm emotional editorial | wa |
| `genkou` | 原稿用紙 | calm editorial emotional | wa |
| `panels` | コマ割り | pop graphic emotional |  |
| `filmstrip` | フィルム | emotional calm graphic |  |
| `quote` | 引用 | editorial emotional calm |  |
| `ruler` | 寸法線 | graphic editorial glitch |  |
| `searchBar` | 検索窓 | pop graphic |  |
| `chat` | チャット | pop emotional |  |
| `notification` | 通知 | pop emotional calm |  |
| `ticket` | チケット | pop graphic editorial |  |
| `rain` | 文字の雨 | glitch graphic emotional |  |
| `hanging` | 吊り下げ | pop calm emotional |  |
| `orbit` | 周回 | calm graphic emotional |  |
| `tunnel` | トンネル | glitch graphic emotional |  |
| `wordCloud` | ワードクラウド | pop editorial graphic |  |
| `bounceLine` | 跳ねる | pop |  |
| `elastic` | ゴム | pop graphic |  |
| `crossBands` | 交差帯 | graphic pop glitch |  |
| `stickerBomb` | ステッカー | pop graphic |  |
| `neon` | ネオン | calm emotional |  |
| `keycaps` | キーキャップ | pop graphic |  |
| `bubbles` | 泡 | pop calm |  |
| `slotMachine` | スロット | pop glitch |  |
| `flipBoard` | パタパタ | graphic editorial |  |
| `credits` | エンドロール | calm editorial emotional |  |
| `zoomRepeat` | 連続拡大 | glitch emotional graphic |  |
| `splitHalves` | 上下割り | graphic glitch editorial |  |
| `columnsBig` | 大小縦組 | editorial calm emotional |  |
| `circleWords` | 同心円 | graphic calm editorial |  |
| `dotMatrix` | ドット表示 | graphic glitch pop |  |
| `depthStack` | 奥行き重ね | graphic emotional glitch |  |
| `typeSpecimen` | 書体見本 | editorial graphic |  |
| `kanjiFocus` | 一字強調 | emotional editorial calm |  |
| `halfVertical` | 縦横混植 | editorial graphic |  |
| `curtain` | 幕 | emotional pop graphic |  |
| `equalizer` | イコライザー | pop graphic glitch |  |
| `tape` | テープ | pop editorial graphic |  |
| `magazine` | 見開き | editorial calm emotional | extra |
| `headlineDeck` | 見出しとリード | editorial graphic calm | extra |
| `contents` | 目次 | editorial calm | extra |
| `footnote` | 脚注 | editorial calm emotional | extra |
| `proofread` | 校正刷り | editorial graphic calm | extra |
| `numbered` | 番号付き | graphic editorial pop | extra |
| `poster` | ポスター | graphic pop editorial | extra |
| `swissGrid` | スイスグリッド | graphic editorial calm | extra |
| `dictionary` | 辞書 | editorial calm emotional | extra |
| `ema` | 絵馬 | emotional calm pop | wa |
| `ransom` | 切り抜き文字 | pop glitch graphic | extra |
| `newspaper` | 新聞 | editorial graphic pop | extra |
| `vinyl` | レコード | emotional pop calm | extra |
| `cassette` | カセット | emotional pop calm | extra |
| `bookSpine` | 背表紙 | calm editorial emotional | extra |
| `polaroid` | ポラロイド | emotional calm pop | extra |
| `stampSheet` | 切手シート | pop graphic calm | extra |
| `postcard` | はがき | emotional calm editorial | wa |
| `letterPaper` | 便箋 | emotional calm | wa |
| `calendar` | カレンダー | pop editorial calm | extra |
| `chochin` | 提灯 | emotional calm pop | wa |
| `routeMap` | 路線図 | graphic pop editorial | extra |
| `stationSign` | 駅名標 | graphic pop editorial | extra |
| `noren` | 暖簾 | calm emotional graphic | wa |
| `tanzaku` | 短冊 | emotional calm pop | wa |
| `omikuji` | おみくじ | emotional calm editorial | wa |
| `kakejiku` | 掛け軸 | calm emotional editorial | wa |
| `shoji` | 障子 | calm emotional graphic | wa |
| `clapper` | カチンコ | pop graphic editorial | extra |
| `warningLabel` | 警告ラベル | graphic glitch pop | extra |
| `priceTag` | 値札 | pop graphic | extra |
| `nameTag` | 名札 | pop emotional | extra |
| `stickyNotes` | 付箋 | pop emotional calm | extra |
| `karuta` | かるた札 | pop emotional editorial | wa |
| `cube` | 立方体 | graphic pop | extra |
| `cylinder` | 円筒 | graphic calm emotional | extra |
| `flipCards` | カードめくり | pop graphic | extra |
| `accordion` | 蛇腹 | pop graphic editorial | extra |
| `flag` | はためく旗 | emotional pop graphic | extra |
| `ribbon` | リボン | pop emotional graphic | extra |
| `pendulum` | 振り子 | calm pop emotional | extra |
| `pile` | 文字の山 | pop emotional graphic | extra |
| `blocks` | 積み木 | pop graphic | extra |
| `balloons` | 文字風船 | pop emotional calm | extra |
| `magnets` | マグネット | pop graphic | extra |
| `tiles` | 文字タイル | pop editorial graphic | extra |
| `bulbs` | 電球サイン | pop emotional graphic | extra |
| `ledScroll` | 電光掲示板 | pop graphic glitch | extra |
| `billboard` | 看板 | pop emotional graphic | extra |
| `crowdBubbles` | 吹き出しの群れ | pop emotional editorial | extra |
| `crossword` | クロスワード | editorial graphic pop | extra |
| `wordSearch` | 文字探し | pop graphic editorial | extra |
| `puzzle` | パズル | pop graphic emotional | extra |
| `shadowPlay` | 影絵 | emotional calm graphic | extra |
| `kaleido` | 万華鏡 | glitch emotional graphic | extra |
| `dominoes` | ドミノ | pop graphic | extra |
| `burst` | ドカン | pop graphic emotional | extra |
| `fisheye` | 魚眼レンズ | pop graphic glitch | extra |
| `wall` | 壁面パース | graphic editorial emotional | extra |
| `origami` | 折り紙 | calm pop emotional | wa |
| `zipper` | ジッパー | pop graphic emotional | extra |
| `sliceStack` | スライス積層 | glitch graphic pop | extra |
| `glitchGrid` | グリッチ格子 | glitch graphic | extra |
| `mosaicTiles` | タイル画 | pop graphic glitch | extra |
| `maskReveal` | 文字窓 | graphic pop emotional | extra |
| `contour` | 等高線 | calm graphic emotional | extra |
| `halftoneBig` | 網点巨大文字 | pop graphic editorial | extra |
| `stencil` | ステンシル | graphic pop editorial | extra |
| `tyKeySplit` | 大字挟み | editorial graphic emotional | typo |
| `tyCropGiant` | 見切れ大文字 | graphic editorial pop | typo |
| `tyCross` | 十字組 | graphic editorial | typo |
| `tyBandHide` | 帯隠れ | graphic pop editorial | typo |
| `tyRuby` | ルビ振り | editorial calm emotional | typo |
| `tyBaseline` | 罫線組 | editorial calm graphic | typo |
| `tyScaleSteps` | 級数上げ | graphic editorial pop | typo |
| `tyJustify` | 幅揃え | graphic pop editorial | typo |
| `tyIndexTable` | 一覧表 | editorial graphic calm | typo |
| `tySplitType` | 断ち割り | graphic glitch pop | typo |
| `tyErode` | 削り反復 | emotional editorial calm | typo |
| `tyVRuler` | 縦目盛り | editorial calm graphic | typo |
| `tyFullTrack` | 全幅字送り | editorial calm graphic | typo |
| `tyStatCount` | 字数表示 | editorial graphic | typo |
| `tyMargin` | 余白 | calm editorial emotional | typo |
| `tyRotBlock` | 回転ブロック | graphic pop editorial | typo |
| `tySquare` | 方形組 | graphic editorial pop | typo |
| `tyLineFocus` | 行中強調 | editorial emotional calm | typo |

## 入り（登場） — `enter`（125）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `cut` | カット |  |  |
| `assemble` | 分解→集合 | glitch calm editorial emotional |  |
| `slice` | スライス | glitch graphic emotional |  |
| `type` | タイプ | calm editorial horror |  |
| `pop` | ポップ | pop |  |
| `drop` | 落下 | pop |  |
| `stretch` | 伸縮 | glitch pop graphic |  |
| `wipe` | ワイプ | calm graphic editorial emotional |  |
| `blur` | ブラー | calm editorial emotional horror |  |
| `spin` | 回転 | pop |  |
| `flicker` | 点滅 | glitch horror |  |
| `scramble` | スクランブル | glitch horror |  |
| `zoom` | ズーム | glitch pop graphic emotional |  |
| `riseMask` | 下から出現 | editorial graphic calm emotional |  |
| `dropMask` | 上から出現 | editorial graphic pop |  |
| `slideL` | 左からスライド | editorial calm pop |  |
| `slideR` | 右からスライド | editorial graphic pop |  |
| `slideWhole` | 全体スライド | pop graphic |  |
| `flipX` | 縦軸フリップ | pop graphic editorial |  |
| `flipY` | 横軸フリップ | pop graphic |  |
| `domino` | ドミノ | pop |  |
| `fold` | 折り開き | graphic editorial |  |
| `unroll` | 巻き開き | calm editorial emotional |  |
| `strokeDraw` | 線画から塗り | calm emotional editorial |  |
| `outlineFill` | 輪郭→塗り | graphic pop editorial |  |
| `splitJoin` | 上下合体 | graphic editorial |  |
| `vSlice` | 縦スライス | graphic glitch |  |
| `shutter` | シャッター | graphic editorial |  |
| `iris` | アイリス | pop emotional graphic |  |
| `diagWipe` | 斜めワイプ | graphic editorial pop |  |
| `blinds` | ブラインド | graphic editorial |  |
| `checker` | 市松 | graphic glitch pop |  |
| `randomOrder` | ランダム順 | pop glitch |  |
| `bounceBig` | 大ジャンプ | pop |  |
| `squashDrop` | 潰れて着地 | pop |  |
| `rubber` | ゴム伸び | pop |  |
| `glitchIn` | グリッチ出現 | glitch |  |
| `echoIn` | 残像集束 | graphic emotional pop |  |
| `whip` | ホイップ | pop graphic |  |
| `skewIn` | スキュー | editorial graphic |  |
| `trackIn` | 字間収束 | calm editorial emotional |  |
| `trackOut` | 字間拡張 | calm editorial pop |  |
| `blurStagger` | ブラー段差 | calm emotional |  |
| `fadeStagger` | 字ごとフェード | calm emotional |  |
| `waveIn` | 波立ち | pop emotional |  |
| `spiralIn` | 螺旋集合 | pop emotional |  |
| `zoomOut` | 巨大→等倍 | pop graphic glitch |  |
| `resolve` | 解読 | glitch editorial |  |
| `magnet` | 磁石 | pop graphic |  |
| `inkBleed` | にじみ | calm emotional |  |
| `neonOn` | ネオン点灯 | glitch emotional pop |  |
| `cursorSweep` | カーソル掃引 | editorial graphic |  |
| `stamp` | スタンプ | pop graphic |  |
| `springIn` | バネ | pop | extra |
| `pendulum` | 振り子 | pop emotional calm | extra |
| `rollIn` | 転がり | pop graphic | extra |
| `slingshot` | パチンコ | pop graphic | extra |
| `rockSettle` | ぐらぐら着地 | pop | extra |
| `bounceBall` | バウンドボール | pop emotional | extra |
| `snapRail` | スナップ整列 | graphic pop editorial | extra |
| `fanOpen` | 扇開き | emotional graphic calm | wa |
| `cylinder` | 円筒回転 | graphic pop editorial | extra |
| `shuffle` | シャッフル | pop glitch graphic | extra |
| `stopMotion` | コマ撮り | pop emotional | extra |
| `ripple` | 波紋 | emotional calm graphic | extra |
| `zipper` | ジッパー | graphic pop | extra |
| `zoomAlt` | 交互ズーム | pop graphic glitch | extra |
| `tiltUp` | 起立 | graphic editorial pop | extra |
| `stickerPeel` | シール貼り | pop graphic editorial | extra |
| `crumple` | くしゃ戻り | pop graphic emotional | extra |
| `noteUnfold` | 手紙開き | emotional calm graphic | extra |
| `tornJoin` | 破れ合わせ | graphic emotional pop | extra |
| `splitFlap` | パタパタ | glitch editorial graphic | extra |
| `overexpose` | 露出オーバー | emotional pop glitch | extra |
| `glint` | グリント | editorial emotional graphic | extra |
| `loupe` | ルーペ | editorial pop calm | extra |
| `filmFeed` | フィルム送り | emotional glitch editorial | extra |
| `backlight` | 逆光 | emotional calm | extra |
| `lightLeak` | 光漏れ | emotional calm pop | extra |
| `heatHaze` | 陽炎 | emotional calm glitch | extra |
| `crtOn` | CRT電源 | glitch pop graphic | extra |
| `interlace` | インターレース | glitch graphic editorial | extra |
| `loadingBar` | ローディング | graphic editorial glitch | extra |
| `dither` | ディザ | glitch graphic | extra |
| `odometer` | ドラム回転 | glitch editorial pop | extra |
| `matrixRain` | データ降下 | glitch graphic | extra |
| `hatchFill` | ハッチ→ベタ | graphic editorial | extra |
| `brushReveal` | 筆払い | emotional editorial calm | wa |
| `inkDrop` | インク滴 | calm emotional graphic | extra |
| `quarters` | 四方集結 | graphic pop | extra |
| `invertBox` | 反転抜け | graphic editorial pop | extra |
| `printRegister` | 版ズレ | graphic pop editorial | extra |
| `echoCount` | カウントイン | pop graphic glitch | extra |
| `liquidFill` | 水位上昇 | emotional calm pop | extra |
| `windBlown` | 風に乗って | emotional calm | extra |
| `strokeOrder` | 一画ずつ | calm emotional editorial | extra |
| `clockWipe` | 時計回り | graphic pop editorial | extra |
| `shadowFirst` | 影落とし | pop graphic emotional | extra |
| `bubbles` | 泡 | pop emotional calm | extra |
| `tokoroten` | ところてん | pop graphic | extra |
| `hrBlinkCreep` | 瞬きの間に | horror emotional | horror |
| `hrJumpScare` | 飛び出し | horror glitch pop | horror |
| `hrUneasy` | 間の悪い出現 | horror editorial | horror |
| `hrVhold` | 垂直同期 | horror glitch | horror |
| `hrMirrorSnap` | 鏡文字 | horror glitch | horror |
| `hrManifest` | 浮かび上がる | horror emotional calm | horror |
| `hrClawReveal` | 爪痕から | horror graphic | horror |
| `knWordSlam` | 語ごとスラム | pop graphic glitch | kinetic |
| `knTypeToSlam` | 打鍵→拡大 | pop editorial graphic | kinetic |
| `knReplaceIn` | 入れ替わり登場 | pop graphic glitch | kinetic |
| `knHingeDrop` | 蝶番おろし | pop graphic | kinetic |
| `knLoopIn` | ループ入り | pop graphic | kinetic |
| `knPushIn` | 押し込み | pop editorial graphic | kinetic |
| `knInertia` | 急ブレーキ | pop graphic | kinetic |
| `knWordSpin` | 語ごと回転 | pop graphic | kinetic |
| `knDiveIn` | 手前から語 | pop emotional graphic | kinetic |
| `knStretchOut` | 伸び出し | pop graphic | kinetic |
| `tyKeyFirst` | キー字先行 | pop graphic editorial emotional | typo |
| `tyLineWipe` | 行送りワイプ | editorial graphic calm | typo |
| `tyZoomOne` | 一字ずつ拡大 | pop graphic emotional | typo |
| `tyUnderLift` | 下線から立つ | editorial graphic pop | typo |
| `tyDotGrow` | 点から字 | pop calm graphic | typo |
| `tyBracketOpen` | 括弧が開く | editorial graphic pop | typo |
| `tyRetype` | 打ち直し | editorial glitch emotional | typo |
| `tyRubyDrop` | ルビから | calm editorial emotional | typo |

## 止め（表示中の動き） — `hold`（52）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `still` | 静止 | calm editorial emotional graphic |  |
| `jitter` | ジッター | glitch pop |  |
| `drift` | ドリフト | calm emotional editorial |  |
| `breathe` | 呼吸 | calm emotional |  |
| `wave` | ウェーブ | pop |  |
| `glitchtick` | グリッチ | glitch |  |
| `float` | ふわふわ | calm emotional |  |
| `sway` | ゆらぎ | calm emotional |  |
| `pulse` | 脈動 | pop graphic |  |
| `shimmer` | きらめき | emotional calm |  |
| `colorRun` | 色が走る | pop graphic |  |
| `rotateSlow` | ゆっくり回転 | calm editorial |  |
| `trackBreathe` | 字間の呼吸 | calm editorial |  |
| `skewWobble` | 斜め揺れ | pop glitch |  |
| `beatHop` | 拍で跳ねる | pop |  |
| `hWave` | 横波 | pop emotional |  |
| `heartbeat` | 鼓動 | emotional pop |  |
| `orbitSmall` | 小さな円運動 | calm pop |  |
| `jelly` | ゼリー | pop |  |
| `scanBand` | 走査帯 | glitch graphic |  |
| `noiseDrift` | ノイズ漂流 | calm emotional |  |
| `tilt` | シーソー | calm editorial |  |
| `zoomSlow` | じわ寄り | calm emotional editorial |  |
| `stretchPulse` | 横伸び拍 | pop graphic |  |
| `glitchJump` | 時々ずれる | glitch |  |
| `echoTrail` | 残像を引く | emotional glitch |  |
| `glowFlicker` | 灯火のゆらぎ | calm emotional | extra |
| `windGust` | 突風 | pop emotional | extra |
| `dangle` | ぶら下がり | calm emotional | extra |
| `eqBounce` | 音圧で伸びる | pop graphic | extra |
| `flashBox` | 拍で反転 | pop graphic glitch | extra |
| `glintSweep` | 光沢 | graphic calm | extra |
| `flipSwap` | 時々裏返る | glitch pop | extra |
| `shadowSway` | 影が揺れる | calm emotional | extra |
| `magnetJiggle` | 磁力 | pop glitch | extra |
| `typeRattle` | タイプの震え | editorial glitch | extra |
| `focusRack` | ピント送り | calm emotional | extra |
| `pluckString` | 弦の振動 | pop emotional | extra |
| `hrTwitch` | 痙攣 | horror glitch | horror |
| `hrStare` | 見つめる字 | horror emotional | horror |
| `hrLagOne` | 遅れる一字 | horror calm | horror |
| `hrFlickerLight` | 切れかけの灯 | horror glitch emotional | horror |
| `knWordPulse` | 語ごとの拍 | pop graphic | kinetic |
| `knCounterRock` | 逆回転ゆれ | pop calm graphic | kinetic |
| `knWordRide` | 語の波乗り | calm emotional pop | kinetic |
| `knTickShift` | 刻みシフト | graphic pop editorial | kinetic |
| `knBeatLean` | 拍で傾く | pop glitch graphic | kinetic |
| `knGapBreath` | 語間の呼吸 | calm editorial emotional | kinetic |
| `tyKeyPulse` | 一字の鼓動 | emotional pop calm | typo |
| `tyReadCursor` | 読み送り | calm editorial pop | typo |
| `tyOutlineBlink` | 白抜き明滅 | glitch graphic pop | typo |
| `tyTrackStep` | 字間ステップ | graphic editorial pop | typo |

## 抜け（退場） — `exit`（109）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `cut` | カット |  |  |
| `explode` | 爆散 | glitch emotional |  |
| `fall` | 崩落 | glitch emotional horror |  |
| `drift` | 霧散 | calm editorial emotional horror |  |
| `slice` | スライス退場 | glitch graphic |  |
| `wipe` | ワイプ退場 | calm graphic editorial |  |
| `shrink` | 収縮 | calm pop |  |
| `blur` | ブラー退場 | calm pop editorial emotional horror |  |
| `stretch` | 伸縮退場 | pop graphic |  |
| `scatter` | 飛散 | pop |  |
| `glitch` | グリッチ退場 | glitch horror |  |
| `sinkMask` | 沈む | calm editorial graphic |  |
| `riseOut` | 上へ抜ける | calm emotional editorial |  |
| `slideOutL` | 左へ流れる | pop graphic |  |
| `slideOutR` | 右へ流れる | pop graphic |  |
| `flipOutX` | 扉が閉まる | graphic pop editorial |  |
| `flipOutY` | パタン倒れ | pop graphic |  |
| `foldOut` | 折り畳み | graphic editorial |  |
| `squash` | 潰れる | glitch pop graphic |  |
| `trackOutWide` | 字間が開く | calm emotional editorial |  |
| `collapse` | 吸い込み | pop graphic |  |
| `zoomThrough` | 手前へ抜ける | emotional pop |  |
| `zoomFar` | 奥へ遠ざかる | emotional calm |  |
| `spinOut` | 回って消える | pop |  |
| `twist` | ねじれ | pop graphic |  |
| `waveOut` | 波で崩れる | pop emotional |  |
| `blurOutStagger` | 字ごとボケ | calm emotional |  |
| `undraw` | 線に戻る | editorial calm graphic |  |
| `outlineOut` | 塗りが抜ける | graphic emotional |  |
| `irisClose` | アイリス | graphic pop editorial |  |
| `diagWipeOut` | 斜めワイプ | graphic editorial |  |
| `blindsClose` | ブラインド | graphic editorial |  |
| `checkerOut` | 市松 | graphic glitch |  |
| `splitApart` | 上下に割れる | graphic pop |  |
| `vSliceDrop` | 縦スライス落下 | graphic glitch |  |
| `melt` | 溶ける | emotional glitch |  |
| `dissolve` | ほろほろ | calm emotional |  |
| `backspace` | バックスペース | editorial glitch |  |
| `scrambleOut` | 記号化 | glitch |  |
| `glitchDissolve` | ブロック化 | glitch |  |
| `echoOut` | 残響 | emotional calm |  |
| `whipOut` | ホイップ | pop graphic |  |
| `gravity` | 重力落下 | pop emotional |  |
| `popOut` | 弾ける | pop |  |
| `burn` | 焼失 | emotional glitch |  |
| `sweepCover` | バーで隠す | graphic editorial pop |  |
| `shatterLite` | 四分割飛散 | pop glitch |  |
| `peelOff` | ステッカー剥がし | pop graphic | extra |
| `crumpleOut` | 丸めて捨てる | pop emotional | extra |
| `tearOut` | 破り捨て | emotional graphic | extra |
| `scorchOut` | 焦げて消える | emotional glitch | extra |
| `overexposeOut` | 白飛び | emotional calm pop | extra |
| `scanOut` | 走査線消去 | glitch graphic | extra |
| `stripesOut` | ストライプ消去 | graphic pop | extra |
| `halftoneOut` | 網点に消える | graphic calm | extra |
| `eraserOut` | 黒板消し | editorial calm | extra |
| `vacuumOut` | 一点に吸われる | pop graphic | extra |
| `sandOut` | 砂になって飛ぶ | emotional calm | extra |
| `shredOut` | シュレッダー | graphic pop | extra |
| `dominoOut` | ドミノ倒し | pop graphic | extra |
| `hingeOut` | 片留めが外れる | pop editorial | extra |
| `rocketOff` | 打ち上げ | pop | extra |
| `bounceOff` | 弾んで去る | pop | extra |
| `balloonOff` | 風船で飛ぶ | emotional calm pop | extra |
| `deflateOut` | しぼんで飛ぶ | pop | extra |
| `hazeOut` | 陽炎に消える | emotional calm | extra |
| `glassBreak` | ガラス割れ | graphic pop glitch | extra |
| `zipOut` | ジッパー | graphic pop | extra |
| `clapShut` | 中央で閉じる | graphic pop | extra |
| `lampOff` | 消灯 | glitch emotional | extra |
| `slotOut` | スロット回転 | glitch pop | extra |
| `clockOut` | 時計ワイプ | graphic editorial | extra |
| `matrixOut` | デジタル雨 | glitch | extra |
| `tornadoOut` | 竜巻 | pop | extra |
| `rollUpOut` | 巻き取る | graphic editorial | extra |
| `snakeOut` | 列になって去る | calm pop | extra |
| `flutterOut` | ひらひら落ちる | emotional calm | extra |
| `rollOff` | 転がって去る | pop | extra |
| `fanClose` | 扇を閉じる | graphic editorial emotional | wa |
| `rgbSplitOut` | 色分解 | glitch pop | extra |
| `shockOut` | 衝撃波 | pop graphic | extra |
| `floodOut` | 水没 | emotional calm | extra |
| `slashOut` | 一刀両断 | graphic emotional pop | extra |
| `mosaicOut` | モザイク | glitch graphic | extra |
| `scribbleOut` | ぐしゃぐしゃ消し | editorial emotional pop | extra |
| `candleOut` | 吹き消す | emotional calm | extra |
| `hrPulledDown` | 引きずり込み | horror glitch emotional | horror |
| `hrLookBack` | 一字残る | horror emotional | horror |
| `hrTurnAway` | 背を向ける | horror calm emotional | horror |
| `hrShiver` | 震えて消える | horror glitch | horror |
| `hrSwallow` | 闇に呑まれる | horror emotional graphic | horror |
| `hrFlickerDie` | 明滅して消える | horror glitch | horror |
| `hrDrain` | 滴り落ちる | horror emotional | horror |
| `knWordKick` | 語ごと蹴り出し | pop graphic | kinetic |
| `knPushOut` | 押し出し退場 | editorial graphic pop | kinetic |
| `knDiveGlyph` | 一字へ突入 | pop emotional graphic | kinetic |
| `knLaunch` | 急発進 | pop graphic | kinetic |
| `knWordBlink` | 一語ずつ消灯 | pop glitch graphic | kinetic |
| `knCloseGap` | 詰めて消える | editorial graphic pop | kinetic |
| `knJumpCutOut` | ジャンプカット | pop glitch graphic | kinetic |
| `knStackAway` | 積んで落とす | pop graphic | kinetic |
| `tyStrike` | 線で消す | editorial graphic emotional | typo |
| `tyToDot` | 点に戻る | calm pop graphic | typo |
| `tyLineFeed` | 改行送り | editorial calm graphic | typo |
| `tyBracketClose` | 括弧閉じ | editorial graphic pop | typo |
| `tyToIndex` | 番号に変わる | editorial glitch graphic | typo |
| `tyKeyLast` | 一字残し | emotional pop graphic | typo |
| `tyUnderSink` | 下線へ沈む | editorial calm graphic | typo |
| `tyFoldVert` | 縦組に折れる | graphic editorial pop | typo |

## 装飾 — `decor`（130）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `brackets` | 枠マーク | graphic editorial |  |
| `rings` | 座標の円 | graphic emotional |  |
| `dots` | ドットの輪 | pop graphic |  |
| `arrows` | 矢印 | pop graphic |  |
| `slash` | スラッシュ | glitch graphic |  |
| `sparks` | スパーク | pop |  |
| `leaders` | 引き出し線 | editorial calm |  |
| `waveform` | 波形 | emotional calm |  |
| `barcode` | バーコード | glitch graphic |  |
| `grid` | グリッド | graphic editorial |  |
| `stripes` | ストライプ | graphic pop |  |
| `blobs` | インクの染み | pop emotional |  |
| `bars` | 荒い帯 | graphic glitch |  |
| `shapes` | 図形 | pop graphic |  |
| `counter` | 大きな数字 | graphic editorial |  |
| `crosshair` | 照準線 | graphic editorial glitch |  |
| `cropMarks` | トンボ | editorial graphic calm |  |
| `reticle` | ロックオン | glitch graphic |  |
| `radar` | レーダー | glitch graphic |  |
| `progressRing` | 進行リング | graphic editorial calm |  |
| `timecodeBar` | タイムコード | editorial glitch graphic |  |
| `rulerEdge` | 端の定規 | editorial graphic calm |  |
| `dimension` | 寸法線 | editorial graphic |  |
| `indexNum` | 通し番号 | editorial graphic calm |  |
| `dateStamp` | 日付写真 | emotional pop calm |  |
| `qrBlock` | QR風ブロック | graphic glitch pop |  |
| `glitchRects` | グリッチ片 | glitch |  |
| `concentricSquares` | 同心四角 | graphic calm editorial |  |
| `triangleSpin` | 回転三角 | graphic pop glitch |  |
| `lineBurst` | 放射線 | pop graphic emotional |  |
| `plusGrid` | プラス格子 | graphic editorial calm |  |
| `guides` | ガイド線 | editorial graphic calm |  |
| `waveLine` | 波線 | calm emotional graphic |  |
| `spiralLine` | 渦巻き | graphic pop calm |  |
| `halftonePatch` | 網点 | graphic pop editorial |  |
| `checkerStrip` | 市松の帯 | pop graphic |  |
| `beatRing` | 拍の輪 | pop emotional calm |  |
| `orbitDots` | 周回する点 | calm emotional graphic |  |
| `constellation` | 星座 | calm emotional editorial |  |
| `confetti` | 紙吹雪 | pop emotional |  |
| `petals` | 花びら | emotional calm pop | wa |
| `rainStreaks` | 雨の筋 | emotional calm glitch |  |
| `snow` | 雪 | calm emotional |  |
| `lightLeak` | 光漏れ | emotional calm pop |  |
| `bokeh` | ボケ玉 | emotional calm pop |  |
| `speedCorner` | 集中線 | pop emotional glitch |  |
| `risingParticles` | 立ち上る粒 | emotional calm glitch |  |
| `twinkle` | きらめき | pop emotional calm |  |
| `brushStroke` | 筆の払い | emotional editorial pop | wa |
| `tapePieces` | マスキングテープ | pop emotional editorial |  |
| `scribbleCircle` | 手描きの囲み | pop emotional editorial |  |
| `scribbleUnder` | 手描き下線 | pop emotional editorial |  |
| `crossOut` | 推敲の走り書き | editorial emotional |  |
| `highlightMark` | 蛍光マーカー | pop editorial emotional |  |
| `heartsStars` | ハートと星 | pop emotional |  |
| `watermarkKanji` | 透かし大漢字 | editorial emotional calm |  |
| `verticalStrip` | 縦書き帯 | editorial calm emotional |  |
| `romajiLine` | ローマ字 | editorial calm graphic |  |
| `bracketsJP` | 隅付き括弧 | pop graphic editorial |  |
| `seal` | 落款 | editorial emotional calm | wa |
| `kamon` | 家紋 | editorial calm emotional | wa |
| `seigaiha` | 青海波 | calm emotional editorial | wa |
| `asanoha` | 麻の葉 | calm editorial emotional | wa |
| `hanabi` | 花火 | emotional pop calm | extra |
| `chochin` | 提灯 | emotional pop calm | wa |
| `shimenawa` | 注連縄 | editorial emotional calm | wa |
| `sensu` | 扇 | emotional editorial calm | wa |
| `tsukiKumo` | 月に雲 | emotional calm editorial | wa |
| `momiji` | 紅葉 | emotional calm | wa |
| `namiGashira` | 波頭 | emotional editorial graphic | wa |
| `kasumi` | 霞 | calm emotional editorial | wa |
| `hexGrid` | 六角格子 | glitch graphic | extra |
| `spectrumRing` | 円形スペクトラム | glitch pop graphic | extra |
| `dataColumns` | データ列 | glitch editorial graphic | extra |
| `spinner` | 読み込み | glitch pop graphic | extra |
| `headingTape` | 方位テープ | glitch graphic editorial | extra |
| `glyphLock` | 文字ロック | glitch graphic editorial | extra |
| `atomOrbit` | 原子軌道 | graphic glitch calm | extra |
| `sonarArcs` | 音波 | pop emotional graphic | extra |
| `circuit` | 回路 | glitch graphic | extra |
| `swatches` | 色見本 | editorial graphic | extra |
| `ruledLines` | 罫線ノート | editorial calm emotional | extra |
| `registration` | 見当合わせ | editorial graphic glitch | extra |
| `punchHoles` | パンチ穴 | editorial calm graphic | extra |
| `staple` | ホチキス | editorial pop emotional | extra |
| `paperClip` | クリップ | editorial pop emotional | extra |
| `indexTabs` | 見出しタブ | editorial pop graphic | extra |
| `vines` | 蔓 | emotional calm pop | extra |
| `cloudPuffs` | 雲 | calm pop emotional | extra |
| `starField` | 星空 | calm emotional | extra |
| `moonPhases` | 月齢 | calm emotional editorial | extra |
| `sunRays` | 陽射し | emotional pop calm | extra |
| `rainRipples` | 雨の波紋 | calm emotional | extra |
| `bubbles` | シャボン玉 | pop emotional calm | extra |
| `smoke` | 煙 | calm emotional editorial | extra |
| `dandelion` | 綿毛 | calm emotional | extra |
| `fireflies` | 蛍 | emotional calm | extra |
| `memphis` | メンフィス | pop graphic | extra |
| `zigzagRibbon` | ジグザグリボン | pop graphic | extra |
| `polkaPatch` | 水玉 | pop graphic calm | extra |
| `stripeCircle` | 縞の円 | graphic pop | extra |
| `decoCorners` | 装飾コーナー | editorial graphic calm | extra |
| `halfCircles` | 半円の積層 | graphic pop calm | extra |
| `loopArrows` | 循環矢印 | graphic pop editorial | extra |
| `starburst` | スターバースト | pop graphic | extra |
| `tally` | 正の字 | editorial pop emotional | extra |
| `cursorClick` | カーソル | pop graphic glitch | extra |
| `windowChrome` | ウィンドウ | pop graphic glitch | extra |
| `progressBar` | 読み込みバー | pop graphic glitch | extra |
| `toggleSwitch` | トグル | pop graphic | extra |
| `notifBell` | 通知 | pop emotional | extra |
| `likeCounter` | いいね | pop emotional | extra |
| `mediaControls` | 再生ボタン | pop graphic emotional | extra |
| `volumeBars` | 音量 | pop glitch graphic | extra |
| `musicNotes` | 音符 | pop emotional calm | extra |
| `hrScratches` | 引っ掻き傷 | horror glitch | horror |
| `hrSigil` | 魔法陣 | horror graphic | horror |
| `hrWatchEye` | 見ている目 | horror graphic | horror |
| `hrStaticPatch` | 砂嵐の欠片 | horror glitch | horror |
| `hrDustBeam` | 光の筋と埃 | horror calm emotional | horror |
| `hrDrips` | 垂れる墨 | horror emotional | horror |
| `hrCracks` | ひび割れ | horror graphic glitch | horror |
| `knSpeedTrail` | 追従スピード線 | pop graphic glitch | kinetic |
| `knWordTicks` | 語カウンター | graphic editorial pop | kinetic |
| `tyColophon` | 奥付 | editorial calm graphic | typo |
| `tyRunningHead` | 柱とノンブル | editorial calm | typo |
| `tyGlyphBody` | 字割り線 | editorial graphic calm | typo |
| `tyTextRule` | 文字罫 | editorial graphic calm | typo |
| `tyTypeScale` | 級数見本 | editorial graphic | typo |
| `tyBigPunct` | 大きな約物 | editorial emotional graphic | typo |

## 文字の加工 — `treat`（62）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `none` | なし |  |  |
| `hrInkBleed` | 滲み垂れ | horror emotional | horror |
| `hrEroded` | 風化 | horror editorial graphic | horror |
| `hrRedact` | 黒塗り | horror editorial graphic | horror |
| `hrDoubleExp` | 二重露光 | horror emotional glitch | horror |
| `knWordScale` | 大小語 | pop graphic editorial | kinetic |
| `knWordPlate` | 語ごと反転 | pop graphic glitch | kinetic |
| `outline` | 袋文字 | graphic pop glitch emotional |  |
| `outlineFill` | 縁取り | pop graphic |  |
| `doubleOutline` | 二重縁 | pop graphic |  |
| `extrude` | 立体 | pop graphic |  |
| `longShadow` | 長い影 | pop graphic |  |
| `hardShadow` | ずらし影 | pop graphic glitch |  |
| `softShadow` | ぼかし影 | calm emotional editorial |  |
| `glow` | 発光 | emotional calm glitch |  |
| `marker` | マーカー | pop graphic editorial |  |
| `underline` | 下線 | editorial calm graphic |  |
| `strike` | 取り消し線 | glitch editorial emotional |  |
| `boxed` | 箱組 | graphic editorial pop |  |
| `gradientV` | 縦グラデ | emotional pop |  |
| `splitColor` | 上下二色 | pop graphic |  |
| `halftone` | 網点 | pop graphic |  |
| `stripes` | ストライプ | pop graphic |  |
| `hatch` | 斜線 | graphic editorial glitch |  |
| `dotted` | 点線輪郭 | calm editorial graphic |  |
| `alternate` | 交互色 | pop graphic |  |
| `italic` | 斜体 | editorial pop emotional |  |
| `wide` | 平体 | graphic pop |  |
| `tall` | 長体 | editorial calm graphic emotional |  |
| `echoOutline` | 輪郭の残響 | glitch emotional graphic |  |
| `emphasisDots` | 傍点 | editorial emotional calm |  |
| `neonOutline` | ネオン管 | glitch emotional pop | extra |
| `chrome` | クローム | pop graphic | extra |
| `rainbow` | 虹色 | pop emotional | extra |
| `glitchSplit` | 色版ズレ | glitch pop | extra |
| `shadowStack` | 多重影 | pop graphic | extra |
| `stencilGap` | ステンシル字 | graphic editorial glitch | extra |
| `waterline` | 水位 | emotional pop calm | extra |
| `karaoke` | カラオケ | emotional pop editorial | extra |
| `sizeWave` | 大小リズム | pop graphic editorial | extra |
| `rotateAlt` | 揺れ字 | pop emotional | extra |
| `baselineShift` | 段違い | pop graphic | extra |
| `fauxBold` | 極太 | graphic pop editorial | extra |
| `circled` | 丸囲み | pop graphic editorial | extra |
| `bracketsQuote` | かぎ括弧 | editorial emotional calm | extra |
| `reflection` | 映り込み | emotional calm editorial | extra |
| `inline` | インライン | editorial pop graphic | extra |
| `sticker` | シール縁 | pop graphic | extra |
| `gradientSweep` | 光沢スイープ | pop emotional | extra |
| `kerningWide` | 字間広め | editorial calm emotional | extra |
| `monoGrid` | 原稿用紙風 | editorial calm emotional | wa |
| `outlineOffset` | 版ズレ袋文字 | pop graphic editorial | extra |
| `toneShadow` | トーン影 | pop graphic editorial | extra |
| `fadeChars` | 余韻 | emotional calm | extra |
| `cutShift` | 断ち切り | graphic glitch pop | extra |
| `focusPull` | ぼかし送り | emotional calm editorial | extra |
| `spotChar` | 一字マーク | pop graphic editorial emotional | extra |
| `ransom` | 切り貼り文字 | pop glitch graphic | extra |
| `tyHollowKey` | 一字抜き | graphic editorial pop | typo |
| `tyHeadRules` | 天地罫 | editorial graphic calm | typo |
| `tyHeadBig` | 頭字強調 | editorial pop emotional | typo |
| `tyIndexSup` | 字番号 | editorial graphic | typo |

## 背景グラフィック — `bg`（66）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `none` | 無地 |  |  |
| `auroraRibbons` | オーロラ | emotional calm | extra |
| `meshBlobs` | メッシュグラデ | calm emotional pop | extra |
| `duotoneSweep` | 二色スイープ | calm pop graphic emotional | extra |
| `horizonGlow` | 惑星の縁 | emotional calm editorial | extra |
| `seigaiha` | 青海波 | calm editorial graphic | wa |
| `asanoha` | 麻の葉 | calm editorial graphic emotional | wa |
| `houndstooth` | 千鳥格子 | graphic editorial pop | extra |
| `herringbone` | ヘリンボーン | editorial calm graphic | extra |
| `argyle` | アーガイル | pop graphic editorial | extra |
| `tartan` | タータン | pop calm editorial | extra |
| `chevron` | 山形 | pop graphic | extra |
| `isoCubes` | 立方体 | graphic pop calm | extra |
| `hexGrid` | 六角格子 | graphic glitch calm | extra |
| `triTess` | 三角モザイク | graphic calm emotional | extra |
| `moire` | モアレ | glitch graphic calm | extra |
| `squareTunnel` | 四角トンネル | glitch graphic pop | extra |
| `spiralArms` | 渦巻き | glitch pop graphic | extra |
| `topoLines` | 等高線 | calm editorial graphic | extra |
| `ridgePlot` | 稜線グラフ | editorial emotional calm | extra |
| `starfield` | 星空 | emotional calm | extra |
| `nightMoon` | 月夜 | emotional calm editorial | extra |
| `skyline` | 街並み | emotional editorial pop | extra |
| `sunsetSun` | 夕日 | emotional calm pop | extra |
| `oceanWaves` | 海の波 | calm emotional editorial | extra |
| `rainWindow` | 雨の窓 | emotional calm editorial | extra |
| `snowLayers` | 雪 | calm emotional | extra |
| `fireworks` | 花火 | pop emotional | extra |
| `cloudLayers` | 雲 | calm emotional pop | extra |
| `mountains` | 山並み | calm emotional editorial | extra |
| `filmStrip` | フィルム | editorial emotional glitch | extra |
| `vhsBand` | VHSノイズ | glitch emotional | extra |
| `tornPaper` | 破れ紙 | editorial emotional pop | extra |
| `godRays` | 光芒 | emotional calm editorial | extra |
| `vignettePulse` | 色の周辺光 | emotional calm pop | extra |
| `kaleidoscope` | 万華鏡 | pop glitch emotional | extra |
| `marble` | 大理石 | calm editorial emotional | extra |
| `paperCut` | 切り絵 | pop emotional calm | extra |
| `hrFailingLamp` | 切れかけの灯 | horror emotional | horror |
| `hrCorridor` | 暗い廊下 | horror graphic | horror |
| `hrMold` | 広がる染み | horror emotional | horror |
| `hrDeadTrees` | 枯れ木の森 | horror calm emotional | horror |
| `sunburst` | 放射 | pop graphic |  |
| `concentric` | 同心円 | calm graphic emotional |  |
| `halftoneFade` | 網点グラデ | pop graphic editorial |  |
| `bigStripes` | 大きな斜線 | graphic pop |  |
| `splitV` | 左右二色 | graphic editorial pop |  |
| `splitH` | 上下二色 | graphic editorial calm |  |
| `splitDiag` | 斜め二色 | graphic pop |  |
| `gradientSweep` | グラデ | calm emotional pop |  |
| `spotlight` | スポットライト | emotional calm editorial |  |
| `tvBars` | テレビの帯 | glitch graphic emotional |  |
| `checker` | 市松 | graphic pop |  |
| `bigChar` | 巨大文字 | editorial emotional graphic calm |  |
| `speedLines` | 集中線 | pop emotional graphic |  |
| `scanBars` | 走査線の帯 | calm glitch editorial |  |
| `dotGrid` | ドット格子 | calm editorial graphic |  |
| `retroGrid` | レトロ格子 | pop glitch graphic |  |
| `bokehBg` | ボケ玉 | emotional calm pop |  |
| `particlesBg` | 舞い上がる粒 | emotional calm pop |  |
| `ripples` | 波紋 | calm emotional graphic |  |
| `polka` | 水玉 | pop graphic |  |
| `eqBars` | 背景イコライザー | pop glitch graphic |  |
| `borderFrame` | 太枠 | graphic pop editorial |  |
| `letterbox` | シネスコ帯 | emotional editorial calm |  |
| `noiseField` | ノイズの揺らぎ | glitch emotional |  |

## カメラ — `cam`（36）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `push` | ゆっくり寄る | calm editorial emotional graphic pop glitch |  |
| `orbitDrift` | 周回 | calm emotional graphic | extra |
| `barrelRoll` | バレルロール | pop glitch graphic | extra |
| `pendulumSway` | 振り子 | emotional pop calm | extra |
| `focusIn` | ピント合わせ | emotional calm editorial | extra |
| `rackFocus` | ピンぼけ | emotional calm editorial | extra |
| `earthquake` | 地震 | glitch pop emotional | extra |
| `floatNoise` | 浮遊 | calm emotional | extra |
| `vertigo` | めまい | emotional glitch | extra |
| `tiltDown` | ティルトダウン | calm editorial emotional | extra |
| `spiralIn` | 渦ズーム | pop graphic emotional | extra |
| `snapPan` | スナップパン | pop glitch graphic | extra |
| `jelly` | ぷるん | pop graphic | extra |
| `hrNervous` | 怯えた手持ち | horror glitch emotional | horror |
| `hrDutchSnap` | 不意の傾き | horror emotional graphic | horror |
| `knReadPan` | 読み追い | pop graphic editorial | kinetic |
| `knTiltKick` | 語で傾く | pop graphic emotional | kinetic |
| `knCardFlip` | カード返し | pop graphic | kinetic |
| `knShearKick` | シアーキック | pop glitch graphic | kinetic |
| `knJumpCut` | ジャンプカット | pop glitch editorial | kinetic |
| `knRushIn` | 奥から突進 | pop graphic emotional | kinetic |
| `pullOut` | 引き | calm emotional editorial |  |
| `panL` | 左パン | calm editorial emotional graphic |  |
| `panR` | 右パン | calm editorial emotional graphic |  |
| `tiltUp` | ティルト | calm emotional editorial |  |
| `dutch` | ダッチ | emotional glitch graphic |  |
| `handheld` | 手持ち | emotional calm editorial |  |
| `beatPunch` | 拍でズーム | pop glitch graphic |  |
| `whipIn` | ホイップイン | pop glitch graphic |  |
| `crashZoom` | クラッシュズーム | pop glitch emotional |  |
| `bounce` | バウンス | pop graphic |  |
| `roll` | ロール | emotional calm glitch |  |
| `driftDiag` | 斜めドリフト | calm emotional editorial graphic |  |
| `shakeHard` | 強い揺れ | glitch pop emotional |  |
| `dollyIn` | ドリー | emotional calm editorial |  |
| `stepZoom` | 段階ズーム | pop graphic glitch |  |

## 画面効果 — `fx`（69）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `chroma` | 色ズレの跳ね | glitch emotional pop graphic |  |
| `shake` | 揺れ | pop glitch emotional |  |
| `slice` | スライスグリッチ | glitch |  |
| `block` | ブロックグリッチ | glitch |  |
| `invert` | 反転 | glitch graphic |  |
| `flash` | フラッシュ | pop emotional glitch |  |
| `zoom` | ズームブラー | pop emotional |  |
| `mosaic` | モザイク | glitch |  |
| `radialChroma` | 放射色収差 | glitch emotional pop | extra |
| `bloomFlash` | ブルーム | pop emotional calm | extra |
| `bulge` | 魚眼 | pop graphic glitch | extra |
| `pixelSort` | ピクセルソート | glitch | extra |
| `interlace` | インターレース | glitch emotional | extra |
| `macroBlock` | ブロックノイズ | glitch | extra |
| `halftone` | 網点 | pop graphic editorial | extra |
| `duotone` | ダブルトーン | pop emotional graphic | extra |
| `ditherBit` | 1bitディザ | glitch graphic pop | extra |
| `rotateSnap` | 傾きスナップ | pop graphic glitch | extra |
| `echoFrames` | 残像エコー | emotional pop glitch | extra |
| `kaleido` | 万華鏡 | pop graphic emotional | extra |
| `bandInvert` | 帯反転 | glitch graphic | extra |
| `lightRays` | 光芒 | emotional pop calm | extra |
| `anamorphic` | アナモフレア | emotional pop calm | extra |
| `heartbeat` | 鼓動 | emotional calm | extra |
| `tvStatic` | 砂嵐 | glitch emotional | extra |
| `dustScratches` | フィルム傷 | emotional calm editorial | extra |
| `filmAdvance` | フィルム送り | emotional editorial calm | extra |
| `perspectiveTilt` | パース揺れ | pop graphic emotional | extra |
| `ripple` | 波紋 | emotional calm pop | extra |
| `focusLines` | 集中線 | pop graphic emotional | extra |
| `speedLines` | 流線 | pop graphic | extra |
| `starGlint` | キラッ | pop emotional | extra |
| `colorBars` | カラーバー | pop graphic glitch | extra |
| `zoomStutter` | ズーム連打 | pop graphic glitch | extra |
| `negativeRing` | 反転リング | graphic pop glitch | extra |
| `edgeDetect` | 輪郭抽出 | graphic glitch editorial | extra |
| `shatter` | ガラス割れ | glitch pop emotional | extra |
| `defocus` | ピンぼけ | emotional calm editorial | extra |
| `snapshot` | シャッター | pop emotional editorial | extra |
| `squash` | 伸縮 | pop graphic | extra |
| `scanBar` | スキャン | graphic editorial glitch | extra |
| `loopScroll` | 横ループ | pop graphic glitch | extra |
| `hrSubliminal` | サブリミナル | horror glitch | horror |
| `hrSignalLoss` | 映像の途切れ | horror glitch editorial | horror |
| `hrPassingShadow` | 横切る影 | horror emotional | horror |
| `panelWipe` | パネルワイプ | pop graphic |  |
| `irisTrans` | アイリス | pop editorial |  |
| `doors` | 扉 | graphic pop |  |
| `blindsTrans` | ブラインド | graphic editorial |  |
| `rgbSplit` | RGB分離 | glitch emotional |  |
| `smear` | 横スミア | glitch |  |
| `vhsRoll` | VHSロール | glitch emotional |  |
| `trackingNoise` | トラッキングノイズ | glitch emotional |  |
| `mirrorFlash` | ミラー | glitch graphic |  |
| `strobe` | ストロボ | glitch pop |  |
| `posterize` | ポスタリゼ | glitch pop graphic |  |
| `hueShift` | 色相シフト | glitch pop emotional |  |
| `tileShift` | タイルずらし | glitch graphic |  |
| `filmBurn` | フィルム焼け | emotional calm editorial |  |
| `whipBlur` | ホイップブラー | pop graphic emotional |  |
| `blackFrame` | 黒コマ | editorial emotional glitch |  |
| `whiteFrame` | 白コマ | emotional pop |  |
| `gridRepeat` | 画面分割 | pop graphic glitch |  |
| `waveWarp` | 波ゆがみ | emotional glitch |  |
| `pixelDrift` | ピクセルずれ | glitch |  |
| `zoomPunch` | ズームパンチ | pop graphic glitch |  |
| `lightSweep` | 光の筋 | pop emotional calm |  |
| `crtOff` | ブラウン管オフ | glitch emotional |  |
| `splitSlide` | 上下スライド | graphic pop glitch |  |

## カット間のつなぎ — `trans`（27）

| key | 名前 | タグ | 要 |
|---|---|---|---|
| `hrStaticCut` | 砂嵐カット | horror glitch | horror |
| `hrBlink` | まばたき | horror emotional | horror |
| `knCornerSwing` | コーナースイング | pop graphic | kinetic |
| `knStutterCut` | 刻みカット | pop glitch graphic | kinetic |
| `knStripSlam` | 短冊スラム | pop graphic | kinetic |
| `wipe` | エッジワイプ | graphic editorial pop | extra |
| `diagonalWipe` | 斜め帯ワイプ | pop graphic | extra |
| `clockWipe` | クロックワイプ | graphic pop editorial | extra |
| `irisOpen` | アイリスイン | emotional pop editorial | extra |
| `pushSlide` | プッシュ | graphic pop editorial | extra |
| `cover` | カバー | editorial graphic calm | extra |
| `uncover` | アンカバー | editorial calm emotional | extra |
| `zoomThrough` | ズームスルー | pop emotional glitch | extra |
| `doorsOpen` | 観音開き | graphic pop emotional | extra |
| `blinds` | ブラインド転換 | graphic editorial calm | extra |
| `checker` | 市松転換 | pop graphic | extra |
| `blockDissolve` | ブロック崩し | glitch graphic | extra |
| `whipPan` | ホイップパン | pop emotional glitch | extra |
| `spinOut` | 回転アウト | pop glitch | extra |
| `inkBlob` | インク | emotional calm pop | extra |
| `shatterTiles` | タイル崩落 | glitch pop emotional | extra |
| `sliceShift` | 短冊ずらし | glitch graphic pop | extra |
| `cubeTurn` | キューブ | graphic pop | extra |
| `flashCross` | フラッシュ転換 | emotional pop calm | extra |
| `pixelate` | モザイク転換 | glitch pop | extra |
| `tyRuleWipe` | 罫線ワイプ | editorial graphic calm | typo |
| `tyGridCells` | 升目送り | editorial graphic | typo |
