import { useMemo } from 'react';
import { CATEGORIES, CATEGORY, OPPOSITE, SIDE_LABEL, STATEMENT_LABEL } from '../../domain/categories';
import { accountsIn } from '../../domain/ledger';
import { generalLedger, usedAccounts } from '../../domain/reports';
import type { AccountId, Book } from '../../domain/types';
import { Badge } from '../Badge';
import { yen } from '../format';
import { Pager } from '../Pager';
import { AccountLink } from './AccountLink';

interface Props {
  book: Book;
  accountId: AccountId | null;
  onAccount: (id: AccountId) => void;
}

const balanceSideLabel = (balance: number) => (balance > 0 ? '借' : balance < 0 ? '貸' : '—');

/** Pick the shown account: the stored one if it still exists, else the first used, else the first. */
export function resolveLedgerAccount(book: Book, id: AccountId | null): AccountId | null {
  if (id && book.accounts.some((a) => a.id === id)) return id;
  return (usedAccounts(book)[0] ?? book.accounts[0])?.id ?? null;
}

export function LedgerPage({ book, accountId, onAccount }: Props) {
  const all = useMemo(() => CATEGORIES.flatMap((c) => accountsIn(book.accounts, c.key)), [book.accounts]);
  const used = useMemo(() => new Set<string>(usedAccounts(book).map((a) => a.id)), [book]);
  const current = resolveLedgerAccount(book, accountId);
  const ledger = current ? generalLedger(book, current) : null;

  // ＜＞ skip accounts without entries (like the balance diagram hides empty blocks);
  // the select still lists every account.
  const stepable = used.size > 0 ? all.filter((a) => used.has(a.id)) : all;
  const index = all.findIndex((a) => a.id === current);
  const prev = stepable.filter((a) => all.indexOf(a) < index).at(-1);
  const next = stepable.find((a) => all.indexOf(a) > index);

  if (!ledger) return <p className="empty">勘定科目がありません</p>;
  const { account, rows } = ledger;
  const c = CATEGORY[account.category];

  return (
    <>
      <Pager
        label="勘定科目"
        className="pager--sub"
        onPrev={prev ? () => onAccount(prev.id) : null}
        onNext={next ? () => onAccount(next.id) : null}
      >
        <select aria-label="勘定科目" value={account.id} onChange={(e) => onAccount(e.target.value as AccountId)}>
          {CATEGORIES.map((cat) => (
            <optgroup key={cat.key} label={`${cat.label}（${STATEMENT_LABEL[cat.statement]}）`}>
              {accountsIn(book.accounts, cat.key).map((a) => (
                <option key={a.id} value={a.id}>{used.has(a.id) ? a.name : `${a.name}（仕訳なし）`}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </Pager>

      <div className="ledger-head">
        <Badge name={account.name} category={account.category} />
        <small>{`${c.label}（${STATEMENT_LABEL[c.statement]}）・増加は${SIDE_LABEL[c.home]}`}</small>
      </div>

      {rows.length === 0 ? (
        <p className="empty">この科目の仕訳はありません</p>
      ) : (
        <table className="report-table ledger-table">
          <thead>
            <tr>
              <th className="no">No.</th>
              <th>相手科目</th>
              <th>摘要</th>
              <th className="num">借方</th>
              <th className="num">貸方</th>
              <th className="dir">借/貸</th>
              <th className="num">残高</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.journalId}-${r.side}`}>
                <td className="no">{r.no}</td>
                <td>
                  {/* The counter account sits on the opposite side of the same journal entry. */}
                  <AccountLink
                    name={r.counter.name}
                    category={r.counter.category}
                    side={OPPOSITE[r.side]}
                    hint="クリックでこの科目の元帳へ"
                    onOpen={() => onAccount(r.counter.id)}
                  />
                </td>
                <td className="desc" title={r.description}>{r.description}</td>
                <td className="num">{r.side === 'debit' ? yen(r.amount) : ''}</td>
                <td className="num">{r.side === 'credit' ? yen(r.amount) : ''}</td>
                <td className="dir">{balanceSideLabel(r.balance)}</td>
                <td className="num">{yen(Math.abs(r.balance))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>合計</td>
              <td className="num">{yen(ledger.debitTotal)}</td>
              <td className="num">{yen(ledger.creditTotal)}</td>
              <td className="dir">{balanceSideLabel(ledger.balance)}</td>
              <td className="num">{yen(Math.abs(ledger.balance))}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <p className="report-note">
        No. は仕訳履歴の番号です。相手科目は仕訳の反対側の科目で、クリックするとその科目の元帳に移ります。
      </p>
    </>
  );
}
