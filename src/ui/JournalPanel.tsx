import { useState } from 'react';
import type { BookAction } from '../domain/book';
import type { CategoryKey } from '../domain/categories';
import { accountMap } from '../domain/ledger';
import { journalNumbers } from '../domain/reports';
import type { View } from '../domain/storage';
import { newAccountId, newJournalId, type AccountId, type Book, type JournalId } from '../domain/types';
import { JournalEntryRow } from './JournalEntryRow';
import { JournalForm } from './JournalForm';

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

  const addAccount = (category: CategoryKey, name: string): AccountId => {
    const id = newAccountId();
    dispatch({ type: 'account/add', id, name, category });
    return id;
  };

  return (
    <>
      <JournalForm
        heading={<h2>仕訳入力</h2>}
        compound={view.compoundForm}
        onCompoundChange={(compoundForm) => onView({ compoundForm })}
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
          onClick={() => onView({ historyNewestFirst: !newestFirst })}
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
          return (
            <JournalEntryRow
              key={j.id}
              entry={j}
              number={numbers.get(j.id)}
              accounts={byId}
              ops={
                <>
                  <button type="button" className="icon-btn" onClick={() => setEditingId(j.id)}>編集</button>
                  <button type="button" className="icon-btn danger" onClick={() => dispatch({ type: 'journal/delete', id: j.id })}>
                    削除
                  </button>
                </>
              }
            />
          );
        })}
      </ol>
    </>
  );
}
