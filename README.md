# カラフル簿記 ponacct

色と形で仕訳がわかる。勘定科目の分類と増減をバッジで見分ける、簿記の学習アプリ。

![カラフル簿記 ponacct：色と形で区別された勘定科目のバッジと、5要素のバランス図](public/og.png)

- アプリ：https://pnspj.github.io/ponacct/
- ガイド：https://pnspj.github.io/ponacct/#guide

## 特徴

- **バッジで分類と増減が見える**：勘定科目を、色で5要素（資産・負債・純資産・収益・費用）、形で財務諸表（貸借対照表は四角、損益計算書は丸）、塗りで増加・減少を表すバッジで表示します。
- **仕訳がすぐ帳票になる**：入力した仕訳は、その場で5要素バランス・総勘定元帳・合計残高試算表・損益計算書・貸借対照表に反映されます。
- **試験と同じ形で書ける**：複合仕訳は答案用紙と同じ借方・貸方4行の形。決算整理モードでは、決算整理前残高試算表から精算表・財務諸表までを作れます（簿記3級の第3問）。
- **自分の色で覚える**：配色は色覚配慮・グレースケール・自分で選ぶ5色などに切り替えられます。
- **登録・インストール不要**：データはお使いのブラウザーの中（localStorage）だけに保存され、外部には送信しません。ファイルへのエクスポート・インポートもできます。

## 開発

```sh
npm install
npm run dev      # 開発サーバー（http://localhost:5173）
npm test         # テスト（Vitest）
npm run build    # 型チェックとビルド（dist/）
```

- React 19・TypeScript・Vite・Zod・culori。main へのプッシュで GitHub Actions がビルドし、GitHub Pages に公開します。
- 設計は [docs/design.md](docs/design.md) にまとめています。
- OGP 画像（`public/og.png`）と `apple-touch-icon.png` は、開発サーバーを起動したうえで `scripts/brand-images.sh` を実行すると作り直せます（Google Chrome を使います）。

## ライセンス

[MIT License](LICENSE) です。脆弱性を見つけたときは、公開の Issue ではなく [SECURITY.md](SECURITY.md) の手順で非公開に報告してください。

## クレジット

ロゴの「ponacct」は [Nunito](https://github.com/googlefonts/nunito)（SIL Open Font License 1.1）の字形をアウトラインにしたものです。
