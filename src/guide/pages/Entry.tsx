import { useMemo } from 'react';
import { buildBook } from '../../domain/samples';
import { BalancePage } from '../../ui/reports/BalancePage';
import { FIRST_STEPS } from '../examples';
import { Entries, Figure, FormFigure, Tip } from '../parts';

/** A single entry from the form to the five-element balance. */
export function Entry() {
  const book = useMemo(() => buildBook(FIRST_STEPS), []);
  return (
    <>
      <p>
        画面は、仕訳の入力と仕訳履歴、帳票の2つに分かれています（広い画面では左右に、狭い画面では上下に並びます）。借方科目・貸方科目を選んで金額と摘要を入れ、「追加」を押すと、仕訳履歴に加わり、帳票にすぐ反映されます。
      </p>

      <h2 id="effect">科目を選ぶと、増減がわかる</h2>
      <p>
        科目を選んだ時点で、バッジが置く側の見え方（塗り／枠だけ）になり、その下に「借方＝資産の増加」のような増減の説明が出ます。「この取引で何が増えて、何が減ったか」を確かめながら入力できます。
      </p>
      <FormFigure spec={FIRST_STEPS} pick={1} compound={false} caption="開業資金の仕訳を入力したところ。「追加」を押すと仕訳履歴に加わります" />

      <h2 id="balance">5要素バランスにすぐ反映される</h2>
      <p>
        最初の帳票「バランス」（5要素バランス）は、資産・負債・純資産・収益・費用の金額をブロックの大きさで表します。仕訳を追加すると、該当するブロックがその場で伸び縮みします。左（資産・費用）と右（負債・純資産・収益）の合計は常に一致します。
      </p>
      <p>たとえば、開業したばかりのお店で次の3件を入力すると:</p>
      <ol className="guide-steps">
        <li>開業資金 1,000,000 を預金に入れると、資産（普通預金）と純資産（資本金）のブロックが同じだけ現れます。</li>
        <li>商品 200,000 を預金から仕入れると、資産が縮んで費用（仕入）が現れます。バランスの左側（資産・費用）の中で振り替わるだけなので、合計は変わりません。</li>
        <li>商品を 300,000 で販売して預金に入金されると、資産と収益（売上）が同じだけ増えます。</li>
      </ol>
      <Entries spec={FIRST_STEPS} />
      <Figure caption="3件を入力したあとの5要素バランス">
        <BalancePage book={book} />
      </Figure>
      <p>収益 300,000 と費用 200,000 の差の 100,000 が、この期間の利益です。帳票での見え方は「<a href="#guide/reports">帳票への反映</a>」で紹介します。</p>

      <h2 id="edit">入力した仕訳を直す</h2>
      <p>仕訳履歴の各行の「編集」で、入力した仕訳を直せます。直した内容も、帳票にすぐ反映されます。</p>
      <Tip>ガイドのトップの「サンプルで試す」から、仕訳の入ったデータでアプリを開けます。実際に1件追加して、バランスが動くようすを見てみてください。</Tip>
    </>
  );
}
