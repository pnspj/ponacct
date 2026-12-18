import { Fragment, type ReactNode } from 'react';
import type { Side } from '../domain/categories';
import { isCompound } from '../domain/ledger';
import type { Account, JournalEntry, JournalLine } from '../domain/types';
import { Badge } from './Badge';
import { yen } from './format';

interface Props {
  entry: JournalEntry;
  number: number | undefined;
  accounts: ReadonlyMap<string, Account>;
  /** Edit/delete buttons in the history; omitted where the row is only shown (the guide). */
  ops?: ReactNode;
}

/** One journal entry as a history row: a single line, or a small transfer slip for a compound entry. */
export function JournalEntryRow({ entry: j, number, accounts, ops }: Props) {
  const badge = (side: Side, line: JournalLine | undefined) => {
    const acc = line && accounts.get(line.accountId);
    return acc && <Badge name={acc.name} category={acc.category} id={acc.id} side={side} />;
  };
  const desc = <div className="desc" title={j.description}>{j.description}</div>;
  const opsCell = <div className="ops">{ops}</div>;

  if (isCompound(j)) {
    // Debit and credit lines side by side, the whole entry edited and deleted as one.
    const rows = Array.from({ length: Math.max(j.debits.length, j.credits.length) }, (_, i) => i);
    const amount = (side: Side, line: JournalLine | undefined) => (
      <div className={`num-cell is-${side}`}>{line && yen(line.amount)}</div>
    );
    return (
      <li className="journal-row jgrid is-compound">
        <div className="jno">{number}</div>
        <div className="compound-body">
          <div className="compound-lines">
            {rows.map((i) => (
              <Fragment key={i}>
                <div className="is-debit">{badge('debit', j.debits[i])}</div>
                {amount('debit', j.debits[i])}
                <div className="compound-credit is-credit">{badge('credit', j.credits[i])}</div>
                {amount('credit', j.credits[i])}
              </Fragment>
            ))}
          </div>
          <div className="compound-foot">
            {desc}
            {opsCell}
          </div>
        </div>
      </li>
    );
  }
  return (
    <li className="journal-row jgrid">
      <div className="jno">{number}</div>
      <div>{badge('debit', j.debits[0])}</div>
      <div>{badge('credit', j.credits[0])}</div>
      <div className="amount num-cell">{yen(j.debits[0]!.amount)}円</div>
      {desc}
      {opsCell}
    </li>
  );
}
