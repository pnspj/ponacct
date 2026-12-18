// Closing-mode reports: the 前T/B as given, the 後T/B it turns into, and the 精算表 that shows how.

import { useMemo, useRef, type ReactNode } from 'react';
import { postTrial, preTrial, worksheet, type AmountPair, type Worksheet } from '../../domain/reports';
import type { Account, AccountId, Book } from '../../domain/types';
import { yen } from '../format';
import { useBackdropClose } from '../useBackdropClose';
import { Badge } from '../Badge';
import { AccountLink } from './AccountLink';
import { CashOverShortWarning } from './CashOverShortWarning';

interface Props {
  book: Book;
  onAccount: (id: AccountId) => void;
}

const cell = (n: number) => (n === 0 ? '' : yen(n));
const sideOf = (p: AmountPair) => (p.debit > 0 ? 'debit' : p.credit > 0 ? 'credit' : null);

/** The account as a badge on the side of its amount; a link to its ledger when onAccount is given. */
function Link({ account, pair, onAccount }: { account: Account; pair: AmountPair; onAccount?: (id: AccountId) => void }) {
  const side = sideOf(pair);
  if (!onAccount) return <Badge name={account.name} category={account.category} id={account.id} {...(side ? { side } : {})} />;
  return (
    <AccountLink
      name={account.name}
      category={account.category}
      id={account.id}
      {...(side ? { side } : {})}
      hint="クリックで元帳へ"
      onOpen={() => onAccount(account.id)}
    />
  );
}

/** Rows the adjustments touched, marked the same way in the 後T/B and the 精算表. */
const rowClass = (r: { changed: boolean; added: boolean }) => (r.added ? 'is-added' : r.changed ? 'is-changed' : undefined);

function RowTag({ changed, added }: { changed: boolean; added: boolean }) {
  if (added) return <span className="row-tag row-tag--added">追加</span>;
  if (changed) return <span className="row-tag row-tag--changed">変更</span>;
  return null;
}

const LEGEND = (
  <>
    <span className="row-tag row-tag--changed">変更</span>は前T/Bから金額が変わった科目、
    <span className="row-tag row-tag--added">追加</span>は決算整理で追加した科目です。
  </>
);

const NO_TRIAL = <p className="empty">前T/Bがまだありません。ヘッダーの「前T/B」から入力します。</p>;

/** 借方 | 勘定科目 | 貸方, the layout exam answer sheets use. */
function PairTable({ children, total }: { children: ReactNode; total: AmountPair }) {
  return (
    <div className="report-scroll">
      <table className="report-table pair-table">
        <thead>
          <tr>
            <th className="num">借方</th>
            <th className="center">勘定科目</th>
            <th className="num">貸方</th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
        <tfoot>
          <tr>
            <td className="num">{yen(total.debit)}</td>
            <td className="center">合計</td>
            <td className="num">{yen(total.credit)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

const check = (t: AmountPair) => (
  <p className={`balance-check ${t.debit === t.credit ? 'ok' : 'ng'}`}>{t.debit === t.credit ? '✓ 借方合計 ＝ 貸方合計' : '✗ 貸借不一致'}</p>
);

export function PreTrialPage({ book, onAccount }: Props) {
  const t = useMemo(() => preTrial(book), [book]);
  if (t.rows.length === 0) return NO_TRIAL;
  return (
    <>
      <PairTable total={t.total}>
        {t.rows.map((r) => (
          <tr key={r.account.id}>
            <td className="num">{cell(r.debit)}</td>
            <td className="center"><Link account={r.account} pair={r} onAccount={onAccount} /></td>
            <td className="num">{cell(r.credit)}</td>
          </tr>
        ))}
      </PairTable>
      {check(t.total)}
    </>
  );
}

export function PostTrialPage({ book, onAccount }: Props) {
  const t = useMemo(() => postTrial(book), [book]);
  if (t.rows.length === 0) return NO_TRIAL;
  const was = (p: AmountPair) => (p.debit ? `借方 ${yen(p.debit)}` : p.credit ? `貸方 ${yen(p.credit)}` : 'なし');
  return (
    <>
      <CashOverShortWarning book={book} />
      <PairTable total={t.total}>
        {t.rows.map((r) => {
          // A balance cleared by the adjustments still shows, as 0 on the side it used to be.
          const zeroSide = r.debit === 0 && r.credit === 0 ? sideOf(r.before) : null;
          const amount = (side: 'debit' | 'credit') => (zeroSide === side ? '0' : cell(r[side]));
          const hint = r.added ? '決算整理で追加した科目（前T/Bにはない）' : r.changed ? `前T/B ${was(r.before)} → ${was(r)}` : undefined;
          return (
            <tr key={r.account.id} className={rowClass(r)} title={hint}>
              <td className="num">{amount('debit')}</td>
              <td className="center">
                <Link account={r.account} pair={r} onAccount={onAccount} />
                <RowTag {...r} />
              </td>
              <td className="num">{amount('credit')}</td>
            </tr>
          );
        })}
      </PairTable>
      {check(t.total)}
      <p className="report-note">
        {LEGEND}行にマウスを乗せると前T/Bの金額を表示します。並び順は5要素順で、同じ区分の中では前T/Bの順のあとに追加した科目が続きます。当期純利益は損益計算書で確かめます。
      </p>
    </>
  );
}

const GROUPS = [
  ['trial', '試算表'],
  ['adjust', '修正記入'],
  ['pl', '損益計算書'],
  ['bs', '貸借対照表'],
] as const;

function WorksheetTable({ ws, onAccount }: { ws: Worksheet; onAccount?: (id: AccountId) => void }) {
  const profit = ws.netIncome >= 0;
  const amount = Math.abs(ws.netIncome);
  // A profit sits on the P/L debit side and the B/S credit side; a loss the other way round.
  const netLine: Record<(typeof GROUPS)[number][0], AmountPair> = {
    trial: { debit: 0, credit: 0 },
    adjust: { debit: 0, credit: 0 },
    pl: profit ? { debit: amount, credit: 0 } : { debit: 0, credit: amount },
    bs: profit ? { debit: 0, credit: amount } : { debit: amount, credit: 0 },
  };
  return (
    <table className="report-table worksheet">
      <thead>
        <tr>
          <th rowSpan={2} className="ws-account">勘定科目</th>
          {GROUPS.map(([k, label]) => (
            <th key={k} colSpan={2} className="center ws-group">{label}</th>
          ))}
        </tr>
        <tr>
          {GROUPS.map(([k]) => (
            <ColHeads key={k} />
          ))}
        </tr>
      </thead>
      <tbody>
        {ws.rows.map((r) => {
          // The badge sits on the side of the adjusted balance (or of the 前T/B, when that cleared to zero).
          const after = sumOf(r.pl, r.bs);
          return (
          <tr key={r.account.id} className={rowClass(r)}>
            <td className="ws-account">
              <Link account={r.account} pair={sideOf(after) ? after : r.trial} {...(onAccount ? { onAccount } : {})} />
              <RowTag {...r} />
            </td>
            {GROUPS.map(([k]) => (
              <Pair key={k} pair={r[k]} />
            ))}
          </tr>
          );
        })}
        <tr className="ws-net">
          <td className="ws-account">{profit ? '当期純利益' : '当期純損失'}</td>
          {GROUPS.map(([k]) => (
            <Pair key={k} pair={netLine[k]} />
          ))}
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td className="ws-account">合計</td>
          {GROUPS.map(([k]) => (
            <Pair key={k} pair={ws.total[k]} always />
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

const sumOf = (a: AmountPair, b: AmountPair): AmountPair => ({ debit: a.debit + b.debit, credit: a.credit + b.credit });

function ColHeads() {
  return (
    <>
      <th className="num ws-debit">借方</th>
      <th className="num">貸方</th>
    </>
  );
}

function Pair({ pair, always = false }: { pair: AmountPair; always?: boolean }) {
  const show = (n: number) => (always ? yen(n) : cell(n));
  return (
    <>
      <td className="num ws-debit">{show(pair.debit)}</td>
      <td className="num">{show(pair.credit)}</td>
    </>
  );
}

export function WorksheetPage({ book, onAccount }: Props) {
  const ws = useMemo(() => worksheet(book), [book]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose();
  if (ws.rows.length === 0) return NO_TRIAL;
  const ok = (['trial', 'adjust', 'pl', 'bs'] as const).every((k) => ws.total[k].debit === ws.total[k].credit);
  return (
    <>
      <CashOverShortWarning book={book} />
      <div className="ws-tools">
        <button type="button" className="icon-btn" onClick={() => dialogRef.current?.showModal()}>拡大</button>
      </div>
      <div className="report-scroll">
        <WorksheetTable ws={ws} onAccount={onAccount} />
      </div>
      <p className={`balance-check ${ok ? 'ok' : 'ng'}`}>{ok ? '✓ どの欄も借方合計 ＝ 貸方合計' : '✗ 貸借不一致の欄があります'}</p>
      <p className="report-note">
        {LEGEND}損益計算書欄の差額が当期純利益（または当期純損失）で、貸借対照表欄の差額と一致します。横にスクロールするか、「拡大」で画面いっぱいに表示します。
      </p>
      <dialog ref={dialogRef} className="ws-dialog" {...backdrop}>
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={() => dialogRef.current?.close()}>×</button>
        <h2>精算表</h2>
        <div className="report-scroll">
          <WorksheetTable ws={ws} />
        </div>
      </dialog>
    </>
  );
}
