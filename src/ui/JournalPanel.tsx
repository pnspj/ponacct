import { useState } from 'react';
import type { BookAction } from '../domain/book';
import type { CategoryKey } from '../domain/categories';
import { accountMap } from '../domain/ledger';
import { journalNumbers } from '../domain/reports';
import { newAccountId, newJournalId, type AccountId, type Book, type JournalId } from '../domain/types';
import { Badge } from './Badge';
import { JournalForm } from './JournalForm';
import { yen } from './format';

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
  newestFirst: boolean;
  onNewestFirst: (newestFirst: boolean) => void;
}

export function JournalPanel({ book, dispatch, newestFirst, onNewestFirst }: Props) {
  const [editingId, setEditingId] = useState<JournalId | null>(null);
  const byId = accountMap(book);
  const numbers = journalNumbers(book);

  const addAccount = (category: CategoryKey, name: string): AccountId => {
    const id = newAccountId();
    dispatch({ type: 'account/add', id, name, category });
    return id;
  };

  return (
    <>
      <h2>仕訳入力</h2>
      <JournalForm
        book={book}
        number={book.journals.length + 1}
        onSubmit={(fields) => dispatch({ type: 'journal/add', entry: { id: newJournalId(), ...fields } })}
        onAddAccount={addAccount}
      />

      <div className="history-head">
        <h2>仕訳履歴</h2>
        <button
          type="button"
          className="icon-btn"
          title="並び順を切り替える"
          onClick={() => onNewestFirst(!newestFirst)}
        >
          {newestFirst ? '新しい順 ↓' : '古い順 ↑'}
        </button>
      </div>
      <ol className="journal-list">
        {book.journals.length === 0 && <li className="empty">まだ仕訳がありません</li>}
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
          const debit = byId.get(j.debitAccountId);
          const credit = byId.get(j.creditAccountId);
          return (
            <li key={j.id} className="journal-row jgrid">
              <div className="jno">{numbers.get(j.id)}</div>
              <div>{debit && <Badge name={debit.name} category={debit.category} side="debit" />}</div>
              <div>{credit && <Badge name={credit.name} category={credit.category} side="credit" />}</div>
              <div className="amount num-cell">{yen(j.amount)}円</div>
              <div className="desc" title={j.description}>{j.description}</div>
              <div className="ops">
                <button type="button" className="icon-btn" onClick={() => setEditingId(j.id)}>編集</button>
                <button type="button" className="icon-btn danger" onClick={() => dispatch({ type: 'journal/delete', id: j.id })}>
                  削除
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
