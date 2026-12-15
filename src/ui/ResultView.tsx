import { MODE_PAGES, pagesOf, type PageKey, type View } from '../domain/storage';
import type { AccountId, Book } from '../domain/types';
import { useMode } from './mode';
import { Pager } from './Pager';
import { BalancePage } from './reports/BalancePage';
import { PostTrialPage, PreTrialPage, WorksheetPage } from './reports/ClosingPages';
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
  pretrial: {
    label: '決算整理前残高試算表',
    short: '前T/B',
    lead: '決算整理前の残高を一覧にした表です。決算整理仕訳を入れても変わりません。',
  },
  posttrial: {
    label: '決算整理後残高試算表',
    short: '後T/B',
    lead: '前T/Bに決算整理仕訳を加えた残高です。前T/Bと見比べて、何が変わったかを確かめます。',
  },
  worksheet: {
    label: '精算表',
    short: '精算表',
    lead: '試算表欄（前T/B）に修正記入欄（決算整理仕訳）を加減し、収益・費用は損益計算書欄へ、資産・負債・純資産は貸借対照表欄へ移します。',
  },
  pl: {
    label: '損益計算書',
    short: '損益',
    lead: '試算表の収益と費用から、当期純利益を求めます。',
  },
  bs: {
    label: '貸借対照表',
    short: '貸借',
    lead: '試算表の資産・負債・純資産に、損益計算書の当期純利益を繰越利益剰余金として加えた期末の財政状態です。',
  },
};

/** The result pane: one report at a time, paged in the order the books are made. */
export function ResultView({ book, view, onView }: Props) {
  const mode = useMode();
  const pages = pagesOf(mode);
  const { extra, flow } = MODE_PAGES[mode];
  const index = pages.indexOf(view.page);
  const go = (page: PageKey) => onView({ page });
  const openLedger = (id: AccountId) => onView({ page: 'ledger', ledgerAccountId: id });
  const step = (delta: -1 | 1) => {
    const page = pages[index + delta];
    return page ? () => go(page) : null;
  };
  const stepButton = (k: PageKey) => (
    <li key={k}>
      <button
        type="button"
        className={`flow-step${k === view.page ? ' is-active' : ''}`}
        aria-current={k === view.page ? 'page' : undefined}
        onClick={() => go(k)}
      >
        {PAGES[k].short}
      </button>
    </li>
  );

  return (
    <div className={`result-view result-view--${mode}`}>
      <Pager label="帳票" className="pager--main" onPrev={step(-1)} onNext={step(1)}>
        <h2 className="pager-title">{PAGES[view.page].label}</h2>
      </Pager>

      <nav className="flow" aria-label="帳票">
        <ul className="flow-extra" aria-label="全体を見る">{extra.map(stepButton)}</ul>
        <ol className="flow-main" aria-label="帳票の流れ">{flow.map(stepButton)}</ol>
      </nav>
      <p className="lead">{PAGES[view.page].lead}</p>

      {view.page === 'balance' && <BalancePage book={book} />}
      {view.page === 'ledger' && (
        <LedgerPage
          book={book}
          accountId={view.ledgerAccountId}
          onAccount={(id) => onView({ ledgerAccountId: id })}
          style={view.ledgerStyle}
          onStyle={(ledgerStyle) => onView({ ledgerStyle })}
        />
      )}
      {view.page === 'trial' && <TrialBalancePage book={book} onAccount={openLedger} />}
      {view.page === 'pretrial' && <PreTrialPage book={book} onAccount={openLedger} />}
      {view.page === 'posttrial' && <PostTrialPage book={book} onAccount={openLedger} />}
      {view.page === 'worksheet' && <WorksheetPage book={book} onAccount={openLedger} />}
      {view.page === 'pl' && <IncomeStatementPage book={book} onAccount={openLedger} onPage={go} />}
      {view.page === 'bs' && <BalanceSheetPage book={book} onAccount={openLedger} onPage={go} />}
    </div>
  );
}
