import { Fragment, useState } from 'react';
import type { BookAction } from '../domain/book';
import type { CategoryKey, Side } from '../domain/categories';
import { accountMap, isCompound } from '../domain/ledger';
import { journalNumbers } from '../domain/reports';
import type { View } from '../domain/storage';
import { newAccountId, newJournalId, type AccountId, type Book, type JournalId, type JournalLine } from '../domain/types';
import { Badge } from './Badge';
import { JournalForm } from './JournalForm';
import { yen } from './format';
import { useMode } from './mode';
import { PreTrialPage } from './reports/ClosingPages';

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
  view: View;
  onView: (view: Partial<View>) => void;
}

export function JournalPanel({ book, dispatch, view, onView }: Props) {
  const [editingId, setEditingId] = useState<JournalId | null>(null);
  const newestFirst = view.historyNewestFirst;
  const byId = accountMap(book);
  const numbers = journalNumbers(book);
  const mode = useMode();
  const closing = mode === 'closing';

  const addAccount = (category: CategoryKey, name: string): AccountId => {
    const id = newAccountId();
    dispatch({ type: 'account/add', id, name, category });
    return id;
  };

  // Closing mode: the left pane can show the 前T/B instead, to set beside the 後T/B or 精算表 on the right.
  const paneSwitch = closing && (
    <div className="seg left-switch" role="group" aria-label="左ペインの表示">
      <button type="button" aria-pressed={view.leftPane === 'journal'} onClick={() => onView({ leftPane: 'journal' })}>決算整理仕訳</button>
      <button type="button" aria-pressed={view.leftPane === 'pretrial'} onClick={() => onView({ leftPane: 'pretrial' })}>前T/B</button>
    </div>
  );
  if (closing && view.leftPane === 'pretrial') {
    return (
      <>
        {paneSwitch}
        <h2>決算整理前残高試算表</h2>
        <div className="left-report">
          <PreTrialPage book={book} onAccount={(id) => onView({ page: 'ledger', ledgerAccountId: id })} />
        </div>
      </>
    );
  }

  return (
    <>
      {paneSwitch}
      <JournalForm
        heading={<h2>{closing ? '決算整理仕訳の入力' : '仕訳入力'}</h2>}
        compound={view.compoundForm}
        onCompoundChange={(compoundForm) => onView({ compoundForm })}
        book={book}
        number={book.journals.length + 1}
        onSubmit={(fields) => dispatch({ type: 'journal/add', entry: { id: newJournalId(), ...fields } })}
        onAddAccount={addAccount}
      />

      <div className="history-head">
        <h2>{closing ? '決算整理仕訳' : '仕訳履歴'}</h2>
        <button
          type="button"
          className="icon-btn"
          title="並び順を切り替える"
          onClick={() => onView({ historyNewestFirst: !newestFirst })}
        >
          {newestFirst ? '新しい順 ↓' : '古い順 ↑'}
        </button>
      </div>
      <ol className="journal-list">
        {book.journals.length === 0 && <li className="empty">{closing ? 'まだ決算整理仕訳がありません' : 'まだ仕訳がありません'}</li>}
        {(newestFirst ? [...book.journals].reverse() : book.journals).map((j) => {
          if (j.id === editingId) {
            return (
              <li key={j.id} className="journal-row">
                <JournalForm
                  book={book}
                  entry={j}
                  number={numbers.get(j.id) ?? 0}
                  onSubmit={(fields) => {
                    dispatch({ type: 'journal/update', entry: { id: j.id, ...fields } });
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                  onAddAccount={addAccount}
                />
              </li>
            );
          }
          const badge = (side: Side, line: JournalLine | undefined) => {
            const acc = line && byId.get(line.accountId);
            return acc && <Badge name={acc.name} category={acc.category} id={acc.id} side={side} />;
          };
          const desc = <div className="desc" title={j.description}>{j.description}</div>;
          const ops = (
            <div className="ops">
              <button type="button" className="icon-btn" onClick={() => setEditingId(j.id)}>編集</button>
              <button type="button" className="icon-btn danger" onClick={() => dispatch({ type: 'journal/delete', id: j.id })}>
                削除
              </button>
            </div>
          );
          if (isCompound(j)) {
            // A small transfer slip: debit and credit lines side by side, the whole entry edited and deleted as one.
            const rows = Array.from({ length: Math.max(j.debits.length, j.credits.length) }, (_, i) => i);
            const amount = (line: JournalLine | undefined) => <div className="num-cell">{line && yen(line.amount)}</div>;
            return (
              <li key={j.id} className="journal-row jgrid is-compound">
                <div className="jno">{numbers.get(j.id)}</div>
                <div className="compound-body">
                  <div className="compound-lines">
                    {rows.map((i) => (
                      <Fragment key={i}>
                        <div>{badge('debit', j.debits[i])}</div>
                        {amount(j.debits[i])}
                        <div className="compound-credit">{badge('credit', j.credits[i])}</div>
                        {amount(j.credits[i])}
                      </Fragment>
                    ))}
                  </div>
                  <div className="compound-foot">
                    {desc}
                    {ops}
                  </div>
                </div>
              </li>
            );
          }
          return (
            <li key={j.id} className="journal-row jgrid">
              <div className="jno">{numbers.get(j.id)}</div>
              <div>{badge('debit', j.debits[0])}</div>
              <div>{badge('credit', j.credits[0])}</div>
              <div className="amount num-cell">{yen(j.debits[0]!.amount)}円</div>
              {desc}
              {ops}
            </li>
          );
        })}
      </ol>
    </>
  );
}
