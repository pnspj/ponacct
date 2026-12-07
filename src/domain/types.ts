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

/** A single (1:1) journal entry. */
export interface JournalEntry {
  readonly id: JournalId;
  readonly debitAccountId: AccountId;
  readonly creditAccountId: AccountId;
  /** Positive integer (yen). */
  readonly amount: number;
  readonly description: string;
}

/** Everything the user enters: the source of truth for every report. */
export interface Book {
  readonly accounts: readonly Account[];
  readonly journals: readonly JournalEntry[];
}
