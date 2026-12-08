import { PAGE_KEYS, type PageKey, type View } from '../domain/storage';
import type { AccountId, Book } from '../domain/types';
import { Pager } from './Pager';
import { BalancePage } from './reports/BalancePage';
import { LedgerPage } from './reports/LedgerPage';
import { BalanceSheetPage, IncomeStatementPage } from './reports/StatementPages';
import { TrialBalancePage } from './reports/TrialBalancePage';

interface Props {
  book: Book;
  view: View;
  onView: (view: Partial<View>) => void;
}

const PAGES: Record<PageKey, { label: string; short: string; lead: string }> = {
  balance: {
    label: '5要素バランス',
    short: 'バランス',
    lead: '仕訳を5要素に集計した全体像です。借方合計と貸方合計は常に一致します。',
  },
  ledger: {
    label: '総勘定元帳',
    short: '元帳',
    lead: '仕訳を勘定科目ごとに書き写した（転記した）帳簿です。',
  },
  trial: {
    label: '合計残高試算表',
    short: '試算表',
    lead: '元帳の合計と残高を一覧にした表です。借方と貸方の一致で、転記の誤りを確かめます。',
  },
  pl: {
    label: '損益計算書',
    short: '損益',
    lead: '試算表の収益と費用から、当期純利益を求めます。',
  },
  bs: {
    label: '貸借対照表',
    short: '貸借',
    lead: '試算表の資産・負債・純資産に、損益計算書の当期純利益を加えた期末の財政状態です。',
  },
};

/** The result pane: one report at a time, paged in the order the books are made. */
export function ResultView({ book, view, onView }: Props) {
  const index = PAGE_KEYS.indexOf(view.page);
  const go = (page: PageKey) => onView({ page });
  const openLedger = (id: AccountId) => onView({ page: 'ledger', ledgerAccountId: id });
  const step = (delta: -1 | 1) => {
    const page = PAGE_KEYS[index + delta];
    return page ? () => go(page) : null;
  };

  return (
    <div className="result-view">
      <Pager label="帳票" className="pager--main" onPrev={step(-1)} onNext={step(1)}>
        <select aria-label="帳票" value={view.page} onChange={(e) => go(e.target.value as PageKey)}>
          {PAGE_KEYS.map((k) => (
            <option key={k} value={k}>{PAGES[k].label}</option>
          ))}
        </select>
      </Pager>

      <ol className="flow" aria-label="帳票の流れ">
        {PAGE_KEYS.map((k) => (
          <li key={k} className={k === 'balance' ? 'flow-overview' : undefined}>
            <button
              type="button"
              className={`flow-step${k === view.page ? ' is-active' : ''}`}
              aria-current={k === view.page ? 'page' : undefined}
              onClick={() => go(k)}
            >
              {PAGES[k].short}
            </button>
          </li>
        ))}
      </ol>
      <p className="lead">{PAGES[view.page].lead}</p>

      {view.page === 'balance' && <BalancePage book={book} />}
      {view.page === 'ledger' && (
        <LedgerPage book={book} accountId={view.ledgerAccountId} onAccount={(id) => onView({ ledgerAccountId: id })} />
      )}
      {view.page === 'trial' && <TrialBalancePage book={book} onAccount={openLedger} />}
      {view.page === 'pl' && <IncomeStatementPage book={book} onAccount={openLedger} onPage={go} />}
      {view.page === 'bs' && <BalanceSheetPage book={book} onAccount={openLedger} onPage={go} />}
    </div>
  );
}
