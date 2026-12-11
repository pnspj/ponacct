// The books, in the order they are made: journal → general ledger → trial
// balance → income statement → balance sheet. Each is a fold over postings.

import { CATEGORIES, type CategoryKey, type Side } from './categories';
import { accountMap, accountsIn, postingsOf, summarize, type CategorySummary } from './ledger';
import type { Account, AccountId, Book, JournalId } from './types';

/** Journal numbers are 1-based positions in entry order; they stand in for dates. */
export const journalNumbers = (book: Book): ReadonlyMap<JournalId, number> =>
  new Map(book.journals.map((j, i) => [j.id, i + 1]));

/** Debit-positive balance → the side it sits on, or null when it is zero. */
const sideOf = (debitMinusCredit: number): Side | null =>
  debitMinusCredit > 0 ? 'debit' : debitMinusCredit < 0 ? 'credit' : null;

// ---------- General ledger ----------

export interface LedgerRow {
  readonly no: number;
  readonly journalId: JournalId;
  /** Which side of this account the amount was posted to. */
  readonly side: Side;
  /** The account on the opposite side of the entry, or 'various' (諸口) when there are several. */
  readonly counter: Account | 'various';
  readonly description: string;
  readonly amount: number;
  /** Running balance, debit-positive. */
  readonly balance: number;
}

export interface Ledger {
  readonly account: Account;
  readonly rows: readonly LedgerRow[];
  readonly debitTotal: number;
  readonly creditTotal: number;
  /** Closing balance, debit-positive. */
  readonly balance: number;
}

export function generalLedger(book: Book, accountId: AccountId): Ledger | null {
  const byId = accountMap(book);
  const account = byId.get(accountId);
  if (!account) return null;
  const rows: LedgerRow[] = [];
  let balance = 0;
  let debitTotal = 0;
  let creditTotal = 0;
  book.journals.forEach((j, i) => {
    for (const p of postingsOf(j)) {
      if (p.accountId !== accountId) continue;
      const others = p.side === 'debit' ? j.credits : j.debits;
      const counter = others.length === 1 ? byId.get(others[0]!.accountId) : 'various';
      if (!counter) continue;
      if (p.side === 'debit') debitTotal += p.amount;
      else creditTotal += p.amount;
      balance = debitTotal - creditTotal;
      rows.push({ no: i + 1, journalId: j.id, side: p.side, counter, description: j.description, amount: p.amount, balance });
    }
  });
  return { account, rows, debitTotal, creditTotal, balance };
}

/** Accounts that appear in at least one journal, in display order. */
export function usedAccounts(book: Book): Account[] {
  const used = new Set<string>(book.journals.flatMap(postingsOf).map((p) => p.accountId));
  return CATEGORIES.flatMap((c) => accountsIn(book.accounts, c.key)).filter((a) => used.has(a.id));
}

// ---------- Trial balance (合計残高試算表) ----------

export interface TrialRow {
  readonly account: Account;
  readonly debitTotal: number;
  readonly creditTotal: number;
  readonly debitBalance: number;
  readonly creditBalance: number;
  readonly balanceSide: Side | null;
}

export interface TrialBalance {
  readonly rows: readonly TrialRow[];
  readonly debitTotal: number;
  readonly creditTotal: number;
  readonly debitBalance: number;
  readonly creditBalance: number;
}

export function trialBalance(book: Book): TrialBalance {
  const rows = usedAccounts(book).map((account): TrialRow => {
    const l = generalLedger(book, account.id)!;
    return {
      account,
      debitTotal: l.debitTotal,
      creditTotal: l.creditTotal,
      debitBalance: Math.max(l.balance, 0),
      creditBalance: Math.max(-l.balance, 0),
      balanceSide: sideOf(l.balance),
    };
  });
  const sum = (f: (r: TrialRow) => number) => rows.reduce((s, r) => s + f(r), 0);
  return {
    rows,
    debitTotal: sum((r) => r.debitTotal),
    creditTotal: sum((r) => r.creditTotal),
    debitBalance: sum((r) => r.debitBalance),
    creditBalance: sum((r) => r.creditBalance),
  };
}

// ---------- Financial statements (勘定式) ----------

/** A statement section: one category's accounts with non-zero balances (home-positive). */
export interface Section extends CategorySummary {
  readonly category: CategoryKey;
}

export interface IncomeStatement {
  readonly expense: Section;
  readonly revenue: Section;
  /** Revenue minus expense; negative is a net loss. */
  readonly netIncome: number;
  /** Both sides after placing net income (or loss) on the balancing side. */
  readonly total: number;
}

export interface BalanceSheet {
  readonly asset: Section;
  readonly liability: Section;
  readonly equity: Section;
  /** Carried over from the income statement into equity. */
  readonly netIncome: number;
  readonly debitTotal: number;
  readonly creditTotal: number;
}

const sectionsOf = (book: Book) => {
  const s = summarize(book);
  const of = (category: CategoryKey): Section => ({ category, ...s[category] });
  return { asset: of('asset'), liability: of('liability'), equity: of('equity'), revenue: of('revenue'), expense: of('expense') };
};

export function incomeStatement(book: Book): IncomeStatement {
  const { revenue, expense } = sectionsOf(book);
  const netIncome = revenue.total - expense.total;
  return { revenue, expense, netIncome, total: Math.max(revenue.total, expense.total) };
}

export function balanceSheet(book: Book): BalanceSheet {
  const { asset, liability, equity, revenue, expense } = sectionsOf(book);
  const netIncome = revenue.total - expense.total;
  return {
    asset,
    liability,
    equity,
    netIncome,
    debitTotal: asset.total,
    creditTotal: liability.total + equity.total + netIncome,
  };
}

/** Where net income goes on the income statement: the debit side for a profit, credit for a loss. */
export const netIncomeSide = (netIncome: number): Side => (netIncome >= 0 ? 'debit' : 'credit');
