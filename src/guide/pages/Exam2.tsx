import { useMemo } from 'react';
import { buildBook } from '../../domain/samples';
import { LedgerPage } from '../../ui/reports/LedgerPage';
import { PREPAID_RENT } from '../examples';
import { Entries, Figure, noop } from '../parts';

/** 第2問: posting to ledger accounts, checked against the T-account ledger. */
export function Exam2() {
  const book = useMemo(() => buildBook(PREPAID_RENT), []);
  const id = (name: string) => book.accounts.find((a) => a.name === name)!.id;
  return (
    <>
      <p>勘定記入の問題は、期首の残高と期中の取引から、勘定口座への記入を答える問題です。</p>

      <h2 id="how">入力のしかた</h2>
      <ol className="guide-steps">
        <li>期首の残高（前期繰越）を、ヘッダーの「開始残高」に入れます（<a href="#guide/opening">開始残高／前T/B</a>）。</li>
        <li>期中の取引と決算整理の仕訳を、仕訳として入力します。</li>
        <li>右側の「元帳」を標準式（T勘定）にすると、勘定記入の答案と同じ左右の形で記入が並びます。</li>
        <li>答案の相手科目欄と、元帳の相手科目（相手が複数なら「諸口」）を照らし合わせます。</li>
      </ol>

      <h2 id="example">例：前受家賃と受取家賃</h2>
      <p>
        会計期間は4/1〜3/31。毎年8/1に、向こう1年分の家賃 120,000 を受け取ります。そのうち翌年4/1〜7/31の4か月分 40,000 は次期の収益なので、期末に前受家賃へ振り替えて繰り越します。前期にも同じ処理をしているので、期首には前受家賃 40,000 が前期繰越として残っています。
      </p>
      <p>開始残高に前受家賃 40,000 を入れ、次の3件を入力します。</p>
      <Entries spec={PREPAID_RENT} />
      <p>
        3件目が期末の決算整理仕訳です。受取家賃を借方に置くので枠だけ（収益の減少）、前受家賃を貸方に置くので塗り（負債の増加）で表示されます。
      </p>
      <Figure caption="前受家賃の元帳（標準式）">
        <LedgerPage book={book} accountId={id('前受家賃')} onAccount={noop} style="standard" onStyle={noop} />
      </Figure>
      <Figure caption="受取家賃の元帳（標準式）">
        <LedgerPage book={book} accountId={id('受取家賃')} onAccount={noop} style="standard" onStyle={noop} />
      </Figure>
      <p>
        受取家賃の残高 120,000 が当期の収益、前受家賃の残高 40,000 が次期に繰り越す金額です。答案の勘定口座と、日付以外の記入（相手科目と金額）を見比べられます。
      </p>

      <h2 id="limits">表示しないもの</h2>
      <ul className="guide-points">
        <li>日付、次期繰越、締め切りの記入は表示しません。期末の残高は元帳の残高式で確認でき、その金額が次期繰越になります。</li>
        <li>
          「損益」勘定には対応していません。問題では、受取家賃のような収益・費用の勘定を決算で損益勘定へ振り替える記入（例：借方 損益 120,000）が問われることがありますが、ponacct では収益・費用の残高をそのまま損益計算書に集計するため、損益勘定への振替は入力できず、元帳にも表示されません。
        </li>
      </ul>
    </>
  );
}
