# バイト収益ノート

シフトをカレンダーに登録して、バイトの振込見込み額を確認するアプリ。データは端末のブラウザ（localStorage）だけに保存する。

```bash
npm install
npm run dev      # 開発
npm test         # 計算のテスト
npm run build    # dist/index.html（1ファイル）を出力
npm run build:pwa  # 一番上の index.html など（公開するスマホ版）を出力
```

スマホでアプリとして使うには、GitHub Pages で `main` ブランチを公開し（`/(root)` と `/docs` に同じ完成版があり、どちらの設定でも動く）、そのページをホーム画面に追加する。アプリを直したら `npm run build:pwa` を実行し、一番上と `docs/` に出力されたファイルもコミットする。`sw.js` がオフライン表示を受け持つ。

## 構成

一番上の `index.html`・`sw.js`・`manifest.webmanifest`・画像と `docs/` は出力された完成版。直接編集せず、`app/` を直す。

- `app/src/lib/pay.ts` 給与の計算（土日祝・深夜・残業・交通費・締め日・年間見込み）
- `app/src/lib/planner.ts` 目標額からの逆算と条件の比較
- `app/src/lib/walls.ts` 年収の壁の基準額。**制度が変わったらここを直す**
- `app/src/lib/holidays.ts` 祝日。法律のルールから計算する（臨時の変更は反映されない）
- `app/src/lib/storage.ts` 保存、読み込み時の検証、バックアップ
- `app/src/components/ui.tsx` 共通コンポーネント、`DESIGN.md` デザインルール

## 計算の決まり

- 深夜（22時〜翌5時）と、1日8時間を超えた分は、土日祝を反映した時給に割増率を掛けて足す。
- 休憩は、指定がなければ深夜以外の時間から引く。
- 基本給・上乗せ・深夜・残業は、1回の勤務ごとに円未満を四捨五入する。勤務先の端数処理によって数円ずれることがある。
- 週40時間を超えた分の残業、所得税、社会保険料は計算しない。
