import { useMemo, type ReactNode } from 'react';
import { CATEGORY, OPPOSITE, SIDE_LABEL } from '../../domain/categories';
import { balanceSheet, incomeStatement, type Section } from '../../domain/reports';
import type { PageKey } from '../../domain/storage';
import { hasEntries } from '../../domain/ledger';
import { RETAINED_EARNINGS_ID, type Account, type AccountId, type Book } from '../../domain/types';
import { Badge } from '../Badge';
import { yen } from '../format';
import { AccountLink } from './AccountLink';
import { CashOverShortWarning } from './CashOverShortWarning';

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

/** A category block: heading with its subtotal, then its accounts. `badgeOf` may replace an account's badge. */
function SectionBlock({ section, badgeOf, onAccount }: {
  section: Section;
  badgeOf?: (account: Account, value: number) => ReactNode | null;
  onAccount: Props['onAccount'];
}) {
  const c = CATEGORY[section.category];
  return (
    <div className={`st-section cat-${section.category}`}>
      <div className="st-head">
        <Badge name={c.label} category={section.category} />
        <span className="st-subtotal">{yen(section.total)}</span>
      </div>
      <ul className="st-lines">
        {section.items.map(({ account, value }) => (
          <Line
            key={account.id}
            value={value}
            badge={
              badgeOf?.(account, value) ?? <AccountLink
                name={account.name}
                category={account.category}
                id={account.id}
                side={value < 0 ? OPPOSITE[c.home] : c.home}
                hint="クリックで元帳へ"
                onOpen={() => onAccount(account.id)}
              />
            }
          />
        ))}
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

const netLabel = (netIncome: number) => (netIncome >= 0 ? '当期純利益' : '当期純損失');

/**
 * On the income statement net income is only the balancing figure that evens the two sides,
 * not an account placed on a side, so it gets a neutral badge and a positive amount.
 */
const NetIncomePlug = ({ netIncome, onPage }: { netIncome: number; onPage: Props['onPage'] }) => (
  <Line
    value={Math.abs(netIncome)}
    badge={
      <button type="button" className="badge-link" onClick={() => onPage('bs')}>
        <span className="badge badge--plug" title={`${netLabel(netIncome)}：左右の合計をそろえる差額（クリックで貸借対照表へ）`}>
          {netLabel(netIncome)}
        </span>
      </button>
    }
  />
);

/**
 * On the balance sheet net income joins 繰越利益剰余金: a profit increases it, a loss decreases it,
 * and the merged amount follows the rule of any equity account (inverted and negative below zero).
 */
const retainedHint = (ledger: number, netIncome: number) => {
  if (netIncome === 0) return `元帳の残高 ${yen(ledger)}。クリックで元帳へ`;
  const net = `${netLabel(netIncome)} ${yen(Math.abs(netIncome))}`;
  const sum = ledger === 0 ? (netIncome > 0 ? net : `− ${net}`) : `元帳の残高 ${yen(ledger)} ${netIncome > 0 ? '＋' : '−'} ${net}`;
  return `${sum}。クリックで損益計算書へ`;
};

export function IncomeStatementPage({ book, onAccount, onPage }: Props) {
  const pl = useMemo(() => incomeStatement(book), [book]);
  if (!hasEntries(book)) return <p className="empty">まだ仕訳がありません</p>;
  const profit = pl.netIncome >= 0;
  const net = <NetIncomePlug netIncome={pl.netIncome} onPage={onPage} />;

  return (
    <>
      <CashOverShortWarning book={book} />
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
        収益と費用の差額が当期純利益（費用の方が多ければ当期純損失）です。差額を少ない側に置いて左右の合計をそろえます。科目ではないので、点線のバッジで表示します。差額は貸借対照表の純資産（繰越利益剰余金）に振り替えられます（クリックで移動）。
      </p>
    </>
  );
}

export function BalanceSheetPage({ book, onAccount, onPage }: Props) {
  const bs = useMemo(() => balanceSheet(book), [book]);
  if (!hasEntries(book)) return <p className="empty">まだ仕訳がありません</p>;

  return (
    <>
      <CashOverShortWarning book={book} />
      <TForm
        debitTotal={bs.debitTotal}
        creditTotal={bs.creditTotal}
        debit={<SectionBlock section={bs.asset} onAccount={onAccount} />}
        credit={
          <>
            {bs.liability.items.length > 0 && <SectionBlock section={bs.liability} onAccount={onAccount} />}
            {bs.equity.items.length > 0 && (
              <SectionBlock
                section={bs.equity}
                onAccount={onAccount}
                badgeOf={(account, value) =>
                  account.id === RETAINED_EARNINGS_ID ? (
                    <AccountLink
                      name={account.name}
                      category="equity"
                      side={value >= 0 ? 'credit' : 'debit'}
                      hint={retainedHint(bs.retainedLedger, bs.netIncome)}
                      onOpen={() => (bs.netIncome !== 0 ? onPage('pl') : onAccount(account.id))}
                    />
                  ) : null
                }
              />
            )}
          </>
        }
      />
      <Check ok={bs.debitTotal === bs.creditTotal} text="資産 ＝ 負債 ＋ 純資産" />
      <p className="report-note">
        損益計算書で求めた当期純利益は、純資産の繰越利益剰余金に振り替えられ、開始残高（前T/B）などの元帳の残高と合算されます（純損失なら減り、マイナスになれば枠だけの表示になります）。これで資産と、負債＋純資産が一致します。
      </p>
    </>
  );
}
