import { useMemo } from 'react';
import { buildBook } from '../../domain/samples';
import { BalancePage } from '../../ui/reports/BalancePage';
import { LedgerPage } from '../../ui/reports/LedgerPage';
import { BalanceSheetPage, IncomeStatementPage } from '../../ui/reports/StatementPages';
import { TrialBalancePage } from '../../ui/reports/TrialBalancePage';
import { BASIC } from '../examples';
import { Entries, Figure, noop, Tip } from '../parts';

/** The reports in the order the books are made, each drawn from the same example. */
export function Reports() {
  const book = useMemo(() => buildBook(BASIC), []);
  const deposit = book.accounts.find((a) => a.name === '普通預金')!.id;
  return (
    <>
      <p>
        右側の帳票は、5要素バランス → 総勘定元帳 → 合計残高試算表 → 損益計算書 → 貸借対照表 の順に並んでいます。帳簿を作る順番そのものなので、＜＞で順に送ると、仕訳の金額がどう集まっていくかを追えます。帳票の中の科目バッジをクリックすると、その科目の元帳に移ります。
      </p>
      <p>このページの図は、すべて次の6件の仕訳から作られています。</p>
      <Entries spec={BASIC} />

      <h2 id="balance">5要素バランス</h2>
      <p>5要素の金額をブロックの大きさで表します。左右の合計は必ず一致します。</p>
      <Figure>
        <BalancePage book={book} />
      </Figure>

      <h2 id="ledger">総勘定元帳</h2>
      <p>
        標準式（T勘定）では、借方と貸方の記入が左右に分かれます。相手科目のバッジは、その仕訳で相手が置かれた側の見え方なので、「普通預金が増えたとき、相手の資本金も増えている」といった関係が色と塗りで読めます。相手が複数の仕訳は「諸口」と表示されます。残高式に切り替えると、記入ごとの残高を追えます。
      </p>
      <Figure caption="普通預金の元帳（標準式）">
        <LedgerPage book={book} accountId={deposit} onAccount={noop} style="standard" onStyle={noop} />
      </Figure>

      <h2 id="trial">合計残高試算表</h2>
      <p>
        科目は資産・負債・純資産（B/S の四角）のあとに収益・費用（P/L の丸）の順で並びます。バッジは残高のある側の見え方なので、資産と費用は借方に、負債・純資産・収益は貸方に残高が並ぶようすが見えます。借方・貸方の合計と残高がそれぞれ一致すれば、転記に誤りがないことがわかります。
      </p>
      <Figure>
        <TrialBalancePage book={book} onAccount={noop} />
      </Figure>

      <h2 id="income">損益計算書</h2>
      <p>丸いバッジ（収益・費用）だけが並びます。左右の差額が当期純利益で、勘定科目ではないので点線のバッジで表示されます。</p>
      <Figure>
        <IncomeStatementPage book={book} onAccount={noop} onPage={noop} />
      </Figure>

      <h2 id="balance-sheet">貸借対照表</h2>
      <p>四角いバッジ（資産・負債・純資産）だけが並びます。当期純利益は純資産の繰越利益剰余金に加わり、資産と負債＋純資産が一致します。</p>
      <Figure>
        <BalanceSheetPage book={book} onAccount={noop} onPage={noop} />
      </Figure>

      <Tip>
        帳票は見るだけで、編集は仕訳の入力と履歴の「編集」で行います。帳票の数字がおかしいときは、元帳でどの仕訳から来た金額かをたどれます。
      </Tip>
    </>
  );
}
