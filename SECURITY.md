# セキュリティポリシー

## 対象

GitHub Pages で公開している最新版（https://pnspj.github.io/ponacct/）と、このリポジトリの `main` ブランチが対象です。古い版への修正は行いません。

ponacct はサーバーを持たない静的な Web アプリです。データはお使いのブラウザーの中（localStorage）だけに保存され、外部には送信しません。たとえば次のようなものを脆弱性として受け付けます。

- インポートしたファイルや URL を通じたスクリプトの実行（XSS など）
- 保存したデータが意図せず外部に送られる、または他のサイトから読み取れる
- ビルドやデプロイの仕組み（GitHub Actions）や依存パッケージに起因する問題

## 報告のしかた

脆弱性は **公開の Issue に書かず**、GitHub の Private vulnerability reporting で非公開に報告してください。

1. https://github.com/pnspj/ponacct/security を開く
2. 「Report a vulnerability」から、内容・再現手順・影響を書いて送る

個人で運営しているため、返信や修正までの期間はお約束できませんが、確認でき次第対応します。修正を公開したあと、必要に応じて GitHub Security Advisory で内容を公表します。

## Reporting a vulnerability (English)

Please do not open a public issue. Report it privately via GitHub's "Report a vulnerability" button on the [Security tab](https://github.com/pnspj/ponacct/security). Only the latest version deployed to GitHub Pages is supported.
