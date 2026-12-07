import { useState, type FormEvent } from 'react';
import type { BookAction } from '../domain/book';
import { CATEGORIES, SIDE_LABEL, STATEMENT_LABEL, type CategoryKey } from '../domain/categories';
import { accountsIn, isAccountUsed } from '../domain/ledger';
import { newAccountId, type Account, type Book } from '../domain/types';
import { Badge } from './Badge';

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
}

function NameInput({ account, dispatch }: { account: Account; dispatch: Props['dispatch'] }) {
  // Commit on blur or Enter, like a native `change` event; a blank name reverts.
  const commit = (input: HTMLInputElement) => {
    if (input.value.trim() && input.value.trim() !== account.name) {
      dispatch({ type: 'account/rename', id: account.id, name: input.value });
    } else {
      input.value = account.name;
    }
  };
  return (
    <input
      type="text"
      aria-label="科目名"
      defaultValue={account.name}
      onBlur={(e) => commit(e.currentTarget)}
      onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget)}
    />
  );
}

export function AccountsPanel({ book, dispatch }: Props) {
  const [category, setCategory] = useState<CategoryKey>('asset');
  const [name, setName] = useState('');

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    dispatch({ type: 'account/add', id: newAccountId(), name, category });
    setName('');
  };

  return (
    <>
      <h2>勘定科目一覧</h2>
      <form className="account-form" autoComplete="off" onSubmit={onAdd}>
        <select value={category} onChange={(e) => setCategory(e.target.value as CategoryKey)}>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>
        <input type="text" placeholder="科目名" required value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="primary">追加</button>
      </form>
      <div>
        {CATEGORIES.map((c) => {
          const rows = accountsIn(book.accounts, c.key);
          return (
            <section key={c.key} className="cat-section">
              <h3>
                <Badge name={c.label} category={c.key} />
                <small>{`${STATEMENT_LABEL[c.statement]}・増加は${SIDE_LABEL[c.home]}・${rows.length}科目`}</small>
              </h3>
              <ol className="account-rows">
                {rows.map((a, i) => {
                  const used = isAccountUsed(book, a.id);
                  return (
                    <li key={a.id} className="account-row">
                      <span className="ord">{a.order}</span>
                      <Badge name={a.name} category={a.category} />
                      <NameInput key={a.name} account={a} dispatch={dispatch} />
                      <span className="ops">
                        <button type="button" className="icon-btn" title="上へ" disabled={i === 0}
                          onClick={() => dispatch({ type: 'account/move', id: a.id, delta: -1 })}>↑</button>
                        <button type="button" className="icon-btn" title="下へ" disabled={i === rows.length - 1}
                          onClick={() => dispatch({ type: 'account/move', id: a.id, delta: 1 })}>↓</button>
                        <button type="button" className="icon-btn danger" disabled={used}
                          title={used ? '仕訳で使用中のため削除できません' : '削除'}
                          onClick={() => dispatch({ type: 'account/delete', id: a.id })}>削除</button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </>
  );
}
