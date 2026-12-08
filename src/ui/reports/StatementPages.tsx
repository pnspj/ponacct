import { useMemo, type ReactNode } from 'react';
import { CATEGORY, OPPOSITE, SIDE_LABEL } from '../../domain/categories';
import { balanceSheet, incomeStatement, type Section } from '../../domain/reports';
import type { PageKey } from '../../domain/storage';
import type { AccountId, Book } from '../../domain/types';
import { Badge } from '../Badge';
import { yen } from '../format';
import { AccountLink } from './AccountLink';

interface Props {
  book: Book;
  onAccount: (id: AccountId) => void;
  onPage: (page: PageKey) => void;
}

/** One line of a statement: a badge on the left, an amount on the right. */
const Line = ({ badge, value }: { badge: ReactNode; value: number }) => (
  <li className="st-line">
    {badge}
    <span className={`num${value < 0 ? ' neg' : ''}`}>{yen(value)}</span>
  </li>
);

/** A category block: heading with its subtotal, then its accounts. `extra` lines join the subtotal. */
function SectionBlock({ section, extra, subtotal, onAccount }: {
  section: Section;
  extra?: ReactNode;
  subtotal?: number;
  onAccount: Props['onAccount'];
}) {
  const c = CATEGORY[section.category];
  return (
    <div className={`st-section cat-${section.category}`}>
      <div className="st-head">
        <Badge name={c.label} category={section.category} />
        <span className="st-subtotal">{yen(subtotal ?? section.total)}</span>
      </div>
      <ul className="st-lines">
        {section.items.map(({ account, value }) => (
          <Line
            key={account.id}
            value={value}
            badge={
              <AccountLink
                name={account.name}
                category={account.category}
                side={value < 0 ? OPPOSITE[c.home] : c.home}
                hint="クリックで元帳へ"
                onOpen={() => onAccount(account.id)}
              />
            }
          />
        ))}
        {extra}
      </ul>
    </div>
  );
}

/** 勘定式: debit on the left, credit on the right, each closed by a total that must agree. */
function TForm({ debit, credit, debitTotal, creditTotal }: {
  debit: ReactNode;
  credit: ReactNode;
  debitTotal: number;
  creditTotal: number;
}) {
  return (
    <div className="tform">
      {([['debit', debit, debitTotal], ['credit', credit, creditTotal]] as const).map(([side, body, total]) => (
        <div key={side} className="tform-col">
          <div className="tform-side">{SIDE_LABEL[side]}</div>
          <div className="tform-body">{body}</div>
          <div className="tform-total">
            <span>合計</span>
            <strong>{yen(total)}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}

const Check = ({ ok, text }: { ok: boolean; text: string }) => (
  <p className={`balance-check ${ok ? 'ok' : 'ng'}`}>{ok ? `✓ ${text}` : '✗ 貸借不一致'}</p>
);

/** Net income is not an account; it is drawn as an equity badge because that is where it ends up. */
const NetIncome = ({ value, to, hint, onPage }: { value: number; to: PageKey; hint: string; onPage: Props['onPage'] }) => (
  <Line
    value={value}
    badge={
      <AccountLink
        name={value >= 0 ? '当期純利益' : '当期純損失'}
        category="equity"
        hint={hint}
        onOpen={() => onPage(to)}
      />
    }
  />
);

export function IncomeStatementPage({ book, onAccount, onPage }: Props) {
  const pl = useMemo(() => incomeStatement(book), [book]);
  if (book.journals.length === 0) return <p className="empty">まだ仕訳がありません</p>;
  const profit = pl.netIncome >= 0;
  const net = <NetIncome value={Math.abs(pl.netIncome)} to="bs" hint="クリックで貸借対照表へ" onPage={onPage} />;

  return (
    <>
      <TForm
        debitTotal={pl.total}
        creditTotal={pl.total}
        debit={
          <>
            <SectionBlock section={pl.expense} onAccount={onAccount} />
            {profit && <ul className="st-lines st-net">{net}</ul>}
          </>
        }
        credit={
          <>
            <SectionBlock section={pl.revenue} onAccount={onAccount} />
            {!profit && <ul className="st-lines st-net">{net}</ul>}
          </>
        }
      />
      <Check ok text={`収益 ${yen(pl.revenue.total)} − 費用 ${yen(pl.expense.total)} ＝ 当期純${profit ? '利益' : '損失'} ${yen(Math.abs(pl.netIncome))}`} />
      <p className="report-note">
        収益と費用の差額が当期純利益です。差額を少ない側に置くと左右の合計がそろいます。当期純利益は純資産を増やすので、貸借対照表の純資産に引き継がれます（クリックで移動）。
      </p>
    </>
  );
}

export function BalanceSheetPage({ book, onAccount, onPage }: Props) {
  const bs = useMemo(() => balanceSheet(book), [book]);
  if (book.journals.length === 0) return <p className="empty">まだ仕訳がありません</p>;
  const showEquity = bs.equity.items.length > 0 || bs.netIncome !== 0;

  return (
    <>
      <TForm
        debitTotal={bs.debitTotal}
        creditTotal={bs.creditTotal}
        debit={<SectionBlock section={bs.asset} onAccount={onAccount} />}
        credit={
          <>
            {bs.liability.items.length > 0 && <SectionBlock section={bs.liability} onAccount={onAccount} />}
            {showEquity && (
              <SectionBlock
                section={bs.equity}
                subtotal={bs.equity.total + bs.netIncome}
                onAccount={onAccount}
                extra={bs.netIncome !== 0 && <NetIncome value={bs.netIncome} to="pl" hint="損益計算書から引き継ぎ。クリックで損益計算書へ" onPage={onPage} />}
              />
            )}
          </>
        }
      />
      <Check ok={bs.debitTotal === bs.creditTotal} text="資産 ＝ 負債 ＋ 純資産" />
      <p className="report-note">
        純資産には、損益計算書で求めた当期純利益（または純損失）が加わります。これで資産と、負債＋純資産が一致します。
      </p>
    </>
  );
}
