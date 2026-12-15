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

/**
 * 現金過不足, closing mode only: a suspense account that may hold a balance on either side and should
 * be cleared by the adjusting entries. Kept as an asset (a credit balance is negative, like a contra
 * account) so every balance-based report works; the UI draws it as a neutral, non-category badge.
 */
export const CASH_OVER_SHORT_ID = 'acc_cash_os' as AccountId;
export const CASH_OVER_SHORT_NAME = '現金過不足';
export const isCashOverShort = (id: string): boolean => id === CASH_OVER_SHORT_ID;
/** 現金, the same id in both presets. In closing mode it heads the assets, with 現金過不足 right after it. */
export const CASH_ID = 'acc_1' as AccountId;

/** Longest data name the inputs take. */
export const TITLE_MAX = 20;
/** Shown for a book without a name; worded as a name so the header spot reads as one. */
export const UNTITLED = '無題の帳簿';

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
  /**
   * The name shown in the header; also the memo of a save slot holding this book. Empty = untitled (UNTITLED).
   * Input stops at TITLE_MAX characters; a longer name read from older data is kept as is.
   */
  readonly title: string;
  readonly accounts: readonly Account[];
  readonly journals: readonly JournalEntry[];
  readonly opening: readonly OpeningLine[];
}

/**
 * Two independent workspaces. 通常 (normal): opening balances plus the period's entries.
 * 決算整理 (closing): a pre-adjustment trial balance plus adjusting entries. Each keeps its own Book.
 * In closing mode `Book.opening` holds the trial balance (any category, home-side positive), so every
 * balance-based report works unchanged.
 */
export const MODES = ['normal', 'closing'] as const;
export type Mode = (typeof MODES)[number];
export const MODE_LABEL: Record<Mode, string> = { normal: '通常', closing: '決算整理' };
