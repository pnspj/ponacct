// Derived views of a Book. Every report (balances today; general ledger, trial
// balance and financial statements later) is a fold over `postings`.

import { BOX_COLUMNS, CATEGORY, effect, type CategoryKey, type Side } from './categories';
import type { Account, AccountId, Book, JournalEntry, JournalId } from './types';

/** Categories an opening balance may use, by the side it lands on (B/S only). */
export const OPENING_CATEGORIES: Record<Side, readonly CategoryKey[]> = {
  debit: ['asset'],
  credit: ['liability', 'equity'],
};

/** One side of a journal entry, as it lands in an account. */
export interface Posting {
  readonly journalId: JournalId;
  readonly accountId: AccountId;
  readonly side: Side;
  readonly amount: number;
}

export const postingsOf = (j: JournalEntry): Posting[] => [
  ...j.debits.map((l): Posting => ({ journalId: j.id, accountId: l.accountId, side: 'debit', amount: l.amount })),
  ...j.credits.map((l): Posting => ({ journalId: j.id, accountId: l.accountId, side: 'credit', amount: l.amount })),
];

/** More than one line on either side. */
export const isCompound = (j: JournalEntry): boolean => j.debits.length > 1 || j.credits.length > 1;

/** A home-side-positive amount turned debit-positive (credit balances negative). */
export const debitPositive = (category: CategoryKey, homeAmount: number): number =>
  CATEGORY[category].home === 'debit' ? homeAmount : -homeAmount;

export const linesTotal = (lines: readonly { readonly amount: number }[]): number =>
  lines.reduce((s, l) => s + l.amount, 0);

export const postings = (book: Book): Posting[] => book.journals.flatMap(postingsOf);

export const accountsIn = (accounts: readonly Account[], category: CategoryKey): Account[] =>
  accounts.filter((a) => a.category === category).sort((a, b) => a.order - b.order);

export const accountMap = (book: Book): ReadonlyMap<string, Account> =>
  new Map(book.accounts.map((a) => [a.id, a]));

/** Signed balance per account: positive means it grew on its home side. */
export function balances(book: Book): Map<AccountId, number> {
  const byId = accountMap(book);
  const result = new Map(book.accounts.map((a) => [a.id, 0]));
  // Opening amounts are already home-side positive.
  for (const o of book.opening) if (result.has(o.accountId)) result.set(o.accountId, result.get(o.accountId)! + o.amount);
  for (const p of postings(book)) {
    const account = byId.get(p.accountId);
    if (!account) continue;
    result.set(p.accountId, (result.get(p.accountId) ?? 0) + p.amount * effect(account.category, p.side));
  }
  return result;
}

export interface CategorySummary {
  /** Accounts with a non-zero balance, in display order. */
  readonly items: readonly { readonly account: Account; readonly value: number }[];
  readonly total: number;
}

export type Summary = Record<CategoryKey, CategorySummary>;

export function summarize(book: Book): Summary {
  const bal = balances(book);
  const of = (key: CategoryKey): CategorySummary => {
    const items = accountsIn(book.accounts, key)
      .map((account) => ({ account, value: bal.get(account.id) ?? 0 }))
      .filter((i) => i.value !== 0);
    return { items, total: items.reduce((s, i) => s + i.value, 0) };
  };
  return { asset: of('asset'), liability: of('liability'), equity: of('equity'), revenue: of('revenue'), expense: of('expense') };
}

/** Left side = asset + expense; right side = liability + equity + revenue. Always equal. */
export const sideTotal = (summary: Summary, side: Side): number =>
  BOX_COLUMNS[side].reduce((s, c) => s + summary[c].total, 0);

export const isAccountUsed = (book: Book, id: AccountId): boolean =>
  book.opening.some((o) => o.accountId === id) ||
  book.journals.some((j) => j.debits.some((l) => l.accountId === id) || j.credits.some((l) => l.accountId === id));

/** Anything to report: a journal entry or an opening balance. */
export const hasEntries = (book: Book): boolean => book.journals.length > 0 || book.opening.length > 0;
