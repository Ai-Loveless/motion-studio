# AGENTS.md — motion-studio

使い方と構成は README.md。ここには Agent（Claude Code / Codex）が守る規則だけを書く。

## 境界

- **Agent が触るのは Spec（`*.spec.json`）と判断だけ。** 描画・変換・検証をプロンプト内で手計算しない。拍→秒、色、サイズは `ms plan` の結果を見る
- 見た目の確認は `ms still`（1フレーム）→ 必要なら `ms render`。全尺レンダーを確認手段にしない
- QC の `FAIL` は直す。`WARN` は理由を添えて報告し、判断は人に渡す
- 同じ手作業を2回したら、Spec テンプレート（`templates/`）か CLI の機能にできないかを報告する（勝手に広げない）

## Decision Lock（ユーザー承認が必要）

- brand の新設・色・書体・モーション値の確定、`status` を `approved` にすること
- Theme / Style / Tone / Hero Moment に当たる Spec の方向性
- 外部送信（Higgsfield 生成、公開、アップロード）

## 形の正本

- 型: `src/spec/schema.ts`（変更したら `npm run ms -- schema` で JSON Schema を再生成）
- 描画は `RenderPlan` だけを見る。描画側（`src/remotion/`）で値を決めない。決めるのは `src/spec/plan.ts`

## 検証

- `npm run typecheck && npm test`
- 描画を変えたら `npm run ms -- render examples/headphone-girl-ed.spec.json` で QC PASS と stills を確認
