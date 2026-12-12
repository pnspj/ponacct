import { useRef, useState } from 'react';
import { isLockedAccount, type BookAction } from '../domain/book';
import { CATEGORIES, SIDE_LABEL, STATEMENT_LABEL, type CategoryKey } from '../domain/categories';
import { accountsIn, isAccountUsed } from '../domain/ledger';
import { newAccountId, type Account, type Book } from '../domain/types';
import { AddAccountInput } from './AddAccountInput';
import { Badge } from './Badge';
import { isComposing } from './keys';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
}

const LOCKED_HINT = '貸借対照表で当期純利益と合算するため、名前の変更・削除はできません';

function NameInput({ account, dispatch }: { account: Account; dispatch: Props['dispatch'] }) {
  const locked = isLockedAccount(account.id);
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
      disabled={locked}
      title={locked ? LOCKED_HINT : undefined}
      onBlur={(e) => commit(e.currentTarget)}
      onKeyDown={(e) => e.key === 'Enter' && !isComposing(e) && commit(e.currentTarget)}
    />
  );
}

/** The chart of accounts, edited in a fixed-width dialog opened from the header. */
export function AccountsDialog({ book, dispatch }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose();
  const [adding, setAdding] = useState<CategoryKey | null>(null);

  return (
    <>
      <button type="button" className="icon-btn header-btn" onClick={() => dialogRef.current?.showModal()}>
        勘定科目
      </button>
      <dialog
        ref={dialogRef}
        className="accounts-dialog"
        onClose={() => setAdding(null)}
        {...backdrop}
      >
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={() => dialogRef.current?.close()}>
          ×
        </button>
        <h2>勘定科目一覧</h2>
        {CATEGORIES.map((c) => {
          const rows = accountsIn(book.accounts, c.key);
          return (
            <details key={c.key} className={`cat-section cat-${c.key}`} open>
              <summary>
                <Badge name={c.label} category={c.key} />
                <small>{`${STATEMENT_LABEL[c.statement]}・増加は${SIDE_LABEL[c.home]}・${rows.length}科目`}</small>
                <button
                  type="button"
                  className="icon-btn cat-add"
                  title={`${c.label}の科目を追加`}
                  aria-label={`${c.label}の科目を追加`}
                  onClick={(e) => {
                    e.preventDefault(); // don't toggle the <details>
                    e.currentTarget.closest('details')!.open = true;
                    setAdding(c.key);
                  }}
                >
                  ＋
                </button>
              </summary>
              <ol className="account-rows">
                {rows.map((a, i) => {
                  const used = isAccountUsed(book, a.id);
                  const locked = isLockedAccount(a.id);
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
                        <button type="button" className="icon-btn danger" disabled={used || locked}
                          title={locked ? LOCKED_HINT : used ? '仕訳・開始残高（前T/B）で使用中のため削除できません' : '削除'}
                          onClick={() => dispatch({ type: 'account/delete', id: a.id })}>削除</button>
                      </span>
                    </li>
                  );
                })}
                {adding === c.key && (
                  <li className="account-row">
                    <span className="ord">{rows.length + 1}</span>
                    <span />
                    <AddAccountInput
                      category={c.key}
                      onAdd={(name) => {
                        dispatch({ type: 'account/add', id: newAccountId(), name, category: c.key });
                        setAdding(null);
                      }}
                      onDone={() => setAdding(null)}
                    />
                  </li>
                )}
              </ol>
            </details>
          );
        })}
      </dialog>
    </>
  );
}
