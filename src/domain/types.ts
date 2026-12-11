import type { CategoryKey } from './categories';

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type AccountId = Brand<string, 'AccountId'>;
export type JournalId = Brand<string, 'JournalId'>;

export const newAccountId = (): AccountId => `acc_${crypto.randomUUID()}` as AccountId;
export const newJournalId = (): JournalId => `jrn_${crypto.randomUUID()}` as JournalId;

export interface Account {
  readonly id: AccountId;
  readonly name: string;
  readonly category: CategoryKey;
  /** 1-based display order within the category. */
  readonly order: number;
}

/** One account and amount on one side of a journal entry. */
export interface JournalLine {
  readonly accountId: AccountId;
  /** Positive integer (yen). */
  readonly amount: number;
}

/**
 * A journal entry: one or more lines per side, equal totals, each account at most once.
 * A single (1:1) entry is just one line on each side; nothing marks an entry as compound.
 */
export interface JournalEntry {
  readonly id: JournalId;
  readonly debits: readonly JournalLine[];
  readonly credits: readonly JournalLine[];
  readonly description: string;
}

/** Everything the user enters: the source of truth for every report. */
export interface Book {
  readonly accounts: readonly Account[];
  readonly journals: readonly JournalEntry[];
}
