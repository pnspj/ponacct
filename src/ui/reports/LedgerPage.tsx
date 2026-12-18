import { Fragment, useMemo, type ReactNode } from 'react';
import { CATEGORIES, OPPOSITE } from '../../domain/categories';
import { accountsIn } from '../../domain/ledger';
import { generalLedger, usedAccounts, type LedgerRow } from '../../domain/reports';
import { LEDGER_STYLES, type LedgerStyle } from '../../domain/storage';
import type { AccountId, Book } from '../../domain/types';
import { yen } from '../format';
import { AccountPicker } from '../AccountPicker';
import { useMode } from '../mode';
import { Pager } from '../Pager';
import { AccountLink } from './AccountLink';

interface Props {
  book: Book;
  accountId: AccountId | null;
  onAccount: (id: AccountId) => void;
  style: LedgerStyle;
  onStyle: (style: LedgerStyle) => void;
}

const STYLE_LABEL: Record<LedgerStyle, string> = { standard: '標準式（T勘定）', balance: '残高式' };

const balanceSideLabel = (balance: number) => (balance > 0 ? '借' : balance < 0 ? '貸' : '—');

/** Pick the shown account: the stored one if it still exists, else the first used, else the first. */
export function resolveLedgerAccount(book: Book, id: AccountId | null): AccountId | null {
  if (id && book.accounts.some((a) => a.id === id)) return id;
  return (usedAccounts(book)[0] ?? book.accounts[0])?.id ?? null;
}

export function LedgerPage({ book, accountId, onAccount, style, onStyle }: Props) {
  const mode = useMode();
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
  const start = mode === 'normal'
    ? { label: '前期繰越', hint: '開始残高から繰り越した残高', note: '開始残高は「前期繰越」として先頭に記入します。' }
    : { label: '決算整理前残高', hint: '前T/Bの残高', note: '前T/Bの残高は「決算整理前残高」として先頭に記入します。' };

  // The counter account sits on the opposite side of the same journal entry.
  const counterCell = ({ counter, side }: LedgerRow) =>
    counter === 'opening' ? (
      <span className="ledger-opening" title={start.hint}>{start.label}</span>
    ) : counter === 'various' ? (
      <span className="badge badge--plug" title="相手科目が複数あることを表します（勘定科目ではありません）">諸口</span>
    ) : (
      <AccountLink
        name={counter.name}
        category={counter.category}
        id={counter.id}
        side={OPPOSITE[side]}
        hint="クリックでこの科目の元帳へ"
        onOpen={() => onAccount(counter.id)}
      />
    );

  return (
    <>
      <div className="ledger-head">
        <Pager
          label="勘定科目"
          className="picker-host"
          onPrev={prev ? () => onAccount(prev.id) : null}
          onNext={next ? () => onAccount(next.id) : null}
        >
          <AccountPicker
            label="勘定科目"
            accounts={book.accounts}
            value={account.id}
            onChange={onAccount}
            dimmed={(a) => (used.has(a.id) ? null : '仕訳なし')}
          />
        </Pager>
        <div className="seg" role="group" aria-label="元帳の形式">
          {LEDGER_STYLES.map((k) => (
            <button key={k} type="button" aria-pressed={k === style} onClick={() => onStyle(k)}>
              {STYLE_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="empty">この科目の仕訳はありません</p>
      ) : style === 'standard' ? (
        <StandardTable rows={rows} debitTotal={ledger.debitTotal} creditTotal={ledger.creditTotal} counterCell={counterCell} />
      ) : (
        <div className="report-scroll">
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
                  <td>{counterCell(r)}</td>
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
        </div>
      )}
      <p className="report-note">
        No. は仕訳履歴の番号です。相手科目は仕訳の反対側の科目で、クリックするとその科目の元帳に移ります。反対側に科目が複数あるときは「諸口」と表示します。{start.note}
      </p>
    </>
  );
}

interface StandardProps {
  rows: readonly LedgerRow[];
  debitTotal: number;
  creditTotal: number;
  counterCell: (row: LedgerRow) => ReactNode;
}

/** 標準式: debits fill the left half and credits the right, each in journal order, so the rows pair up only by position. */
function StandardTable({ rows, debitTotal, creditTotal, counterCell }: StandardProps) {
  const debits = rows.filter((r) => r.side === 'debit');
  const credits = rows.filter((r) => r.side === 'credit');
  const lines = Array.from({ length: Math.max(debits.length, credits.length) }, (_, i) => i);
  const half = (r: LedgerRow | undefined, credit: boolean) => {
    const edge = credit ? ' t-split' : '';
    return r ? (
      <>
        <td className={`no${edge}`}>{r.no}</td>
        <td title={r.description || undefined}>{counterCell(r)}</td>
        <td className="num">{yen(r.amount)}</td>
      </>
    ) : (
      <>
        <td className={`no${edge}`} />
        <td />
        <td />
      </>
    );
  };
  return (
    <table className="report-table ledger-table t-account">
      {/* Fixed layout with mirrored column widths keeps the T's stem in the middle. */}
      <colgroup>
        {[0, 1].map((i) => (
          <Fragment key={i}>
            <col className="t-no" />
            <col />
            <col className="t-amount" />
          </Fragment>
        ))}
      </colgroup>
      <thead>
        <tr className="t-sides">
          <th colSpan={3}>借方</th>
          <th colSpan={3} className="t-split">貸方</th>
        </tr>
        <tr>
          <th className="no">No.</th>
          <th>相手科目</th>
          <th className="num">金額</th>
          <th className="no t-split">No.</th>
          <th>相手科目</th>
          <th className="num">金額</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((i) => (
          <tr key={i}>
            {half(debits[i], false)}
            {half(credits[i], true)}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={2}>借方合計</td>
          <td className="num">{yen(debitTotal)}</td>
          <td colSpan={2} className="t-split">貸方合計</td>
          <td className="num">{yen(creditTotal)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
