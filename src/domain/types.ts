import type { CategoryKey } from './categories';

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type AccountId = Brand<string, 'AccountId'>;
export type JournalId = Brand<string, 'JournalId'>;

export const newAccountId = (): AccountId => `acc_${crypto.randomUUID()}` as AccountId;
export const newJournalId = (): JournalId => `jrn_${crypto.randomUUID()}` as JournalId;

/**
 * 繰越利益剰余金, fixed to its preset id. The balance sheet adds net income to it,
 * so it cannot be renamed or deleted.
 */
export const RETAINED_EARNINGS_ID = 'acc_13' as AccountId;
export const RETAINED_EARNINGS_NAME = '繰越利益剰余金';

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

/**
 * A balance carried over from the previous period (asset, liability or equity).
 * The side follows the category: positive is the home side, negative the other (contra accounts, deficits).
 */
export interface OpeningLine {
  readonly accountId: AccountId;
  /** Non-zero integer (yen), home-side positive. */
  readonly amount: number;
}

/** Everything the user enters: the source of truth for every report. */
export interface Book {
  readonly accounts: readonly Account[];
  readonly journals: readonly JournalEntry[];
  readonly opening: readonly OpeningLine[];
}
