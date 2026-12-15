// All changes to a Book go through this reducer, so they stay pure and testable.

import { CATEGORIES, CATEGORY, type CategoryKey, type Side } from './categories';
import { accountsIn, debitPositive, isAccountUsed, linesTotal, OPENING_CATEGORIES } from './ledger';
import { CASH_ID, CASH_OVER_SHORT_ID, CASH_OVER_SHORT_NAME, RETAINED_EARNINGS_ID, type Account, type AccountId, type Book, type JournalEntry, type JournalId, type JournalLine, type Mode, type OpeningLine } from './types';

const PRESET: Record<CategoryKey, readonly string[]> = {
  asset: ['現金', '普通預金', '売掛金', '商品', '前払費用', '備品'],
  liability: ['買掛金', '未払金', '借入金', '前受金', '預り金'],
  // 繰越利益剰余金 must stay acc_13 (RETAINED_EARNINGS_ID).
  equity: ['資本金', '繰越利益剰余金'],
  revenue: ['売上', '受取利息', '受取手数料', '雑収入'],
  expense: ['仕入', '給料', '旅費交通費', '通信費', '消耗品費', '水道光熱費', '支払家賃', '支払利息'],
};

/**
 * Closing mode starts with the accounts a year-end adjustment problem usually needs.
 * 商品 becomes 繰越商品 (same id); accounts shared with the normal preset keep their ids, so
 * 繰越利益剰余金 stays acc_13, 現金過不足 has its own fixed id, and the rest get acc_c1, acc_c2, … in this order.
 */
const CLOSING_PRESET: Record<CategoryKey, readonly string[]> = {
  asset: ['現金', CASH_OVER_SHORT_NAME, '当座預金', '普通預金', '売掛金', '貸倒引当金', '繰越商品', '貯蔵品', '前払費用', '未収収益', '仮払法人税等', '備品', '減価償却累計額'],
  liability: ['買掛金', '未払金', '借入金', '前受金', '預り金', '未払費用', '前受収益', '未払法人税等'],
  equity: ['資本金', '繰越利益剰余金'],
  revenue: ['売上', '受取利息', '受取手数料', '雑収入'],
  expense: ['仕入', '給料', '旅費交通費', '通信費', '消耗品費', '水道光熱費', '支払家賃', '保険料', '租税公課', '支払利息', '減価償却費', '貸倒引当金繰入', '雑損', '法人税等'],
};

/** The initial chart of accounts. In normal mode ids acc_1..acc_25 match data saved by v0.1. */
export function presetBook(mode: Mode = 'normal'): Book {
  let n = 0;
  const normalIds = new Map(CATEGORIES.flatMap(({ key }) => PRESET[key].map((name) => [name, `acc_${++n}` as AccountId] as const)));
  normalIds.set('繰越商品', normalIds.get('商品')!);
  normalIds.set(CASH_OVER_SHORT_NAME, CASH_OVER_SHORT_ID);
  let extra = 0;
  const preset = mode === 'normal' ? PRESET : CLOSING_PRESET;
  return {
    title: '',
    accounts: CATEGORIES.flatMap(({ key }) =>
      preset[key].map((name, i) => ({
        id: normalIds.get(name) ?? (`acc_c${++extra}` as AccountId),
        name,
        category: key,
        order: i + 1,
      })),
    ),
    journals: [],
    opening: [],
  };
}

/** Accounts the user may not rename or delete. */
export const isLockedAccount = (id: AccountId): boolean => id === RETAINED_EARNINGS_ID || id === CASH_OVER_SHORT_ID;

/**
 * In closing mode (a book with 現金過不足) 現金 and 現金過不足 head the assets in that order, so 現金過不足
 * shows right after 現金 everywhere. Neither can be moved, deleted, or passed by another account.
 */
export const isPinnedAccount = (book: Book, id: AccountId): boolean =>
  id === CASH_OVER_SHORT_ID || (id === CASH_ID && book.accounts.some((a) => a.id === CASH_OVER_SHORT_ID));

/** 前T/B lines with 現金過不足 moved right after 現金 (or to the top, without 現金). */
export function cashOverShortAfterCash<T extends { readonly accountId: string }>(lines: readonly T[]): T[] {
  const cos = lines.find((l) => l.accountId === CASH_OVER_SHORT_ID);
  if (!cos) return [...lines];
  const rest = lines.filter((l) => l !== cos);
  const at = rest.findIndex((l) => l.accountId === CASH_ID) + 1;
  return [...rest.slice(0, at), cos, ...rest.slice(at)];
}

export type BookAction =
  | { type: 'journal/add'; entry: JournalEntry }
  | { type: 'journal/update'; entry: JournalEntry }
  | { type: 'journal/delete'; id: JournalId }
  | { type: 'account/add'; id: AccountId; name: string; category: CategoryKey }
  | { type: 'account/rename'; id: AccountId; name: string }
  | { type: 'account/move'; id: AccountId; delta: -1 | 1 }
  | { type: 'account/delete'; id: AccountId }
  | { type: 'opening/set'; lines: readonly OpeningLine[] }
  | { type: 'book/title'; title: string }
  | { type: 'book/replace'; book: Book };

const renumber = (accounts: readonly Account[], category: CategoryKey): Account[] => {
  const order = new Map(accountsIn(accounts, category).map((a, i) => [a.id, i + 1]));
  return accounts.map((a) => (order.has(a.id) ? { ...a, order: order.get(a.id)! } : a));
};

export function bookReducer(book: Book, action: BookAction): Book {
  switch (action.type) {
    case 'journal/add':
      return { ...book, journals: [...book.journals, action.entry] };
    case 'journal/update':
      return { ...book, journals: book.journals.map((j) => (j.id === action.entry.id ? action.entry : j)) };
    case 'journal/delete':
      return { ...book, journals: book.journals.filter((j) => j.id !== action.id) };
    case 'account/add': {
      const name = action.name.trim();
      if (!name) return book;
      const maxOrder = Math.max(0, ...accountsIn(book.accounts, action.category).map((a) => a.order));
      return { ...book, accounts: [...book.accounts, { id: action.id, name, category: action.category, order: maxOrder + 1 }] };
    }
    case 'account/rename': {
      const name = action.name.trim();
      if (!name || isLockedAccount(action.id)) return book;
      return { ...book, accounts: book.accounts.map((a) => (a.id === action.id ? { ...a, name } : a)) };
    }
    case 'account/move': {
      const target = book.accounts.find((a) => a.id === action.id);
      if (!target || isPinnedAccount(book, action.id)) return book;
      const rows = accountsIn(book.accounts, target.category);
      const neighbor = rows[rows.indexOf(target) + action.delta];
      if (!neighbor || isPinnedAccount(book, neighbor.id)) return book;
      const swapped = new Map([[target.id, neighbor.order], [neighbor.id, target.order]]);
      return { ...book, accounts: book.accounts.map((a) => (swapped.has(a.id) ? { ...a, order: swapped.get(a.id)! } : a)) };
    }
    case 'account/delete': {
      const target = book.accounts.find((a) => a.id === action.id);
      if (!target || isLockedAccount(action.id) || isPinnedAccount(book, action.id) || isAccountUsed(book, action.id)) return book;
      return { ...book, accounts: renumber(book.accounts.filter((a) => a.id !== action.id), target.category) };
    }
    case 'opening/set':
      return { ...book, opening: action.lines };
    case 'book/title':
      return { ...book, title: action.title.trim() };
    case 'book/replace':
      return action.book;
  }
}

/** One form row before validation; a row with neither account nor amount is ignored. */
export interface DraftLine {
  readonly accountId: string;
  readonly amount: string;
}

/** Raw form input for a journal entry, before validation. */
export interface JournalDraft {
  readonly debits: readonly DraftLine[];
  readonly credits: readonly DraftLine[];
  readonly description: string;
}

export const ENTRY_ERROR = {
  account: '借方・貸方の科目を選択してください',
  amount: '金額は1以上の整数で入力してください',
  duplicate: '同じ科目は1つの仕訳に1回だけ指定できます',
  unbalanced: '借方合計と貸方合計が一致しません',
} as const;

/** The rules every journal entry obeys, for form input and stored data alike. Null when it does. */
export function entryError(
  knownIds: ReadonlySet<string>,
  debits: readonly { accountId: string; amount: number }[],
  credits: readonly { accountId: string; amount: number }[],
): string | null {
  const all = [...debits, ...credits];
  if (debits.length === 0 || credits.length === 0 || all.some((l) => !knownIds.has(l.accountId))) return ENTRY_ERROR.account;
  if (all.some((l) => !Number.isInteger(l.amount) || l.amount < 1)) return ENTRY_ERROR.amount;
  if (new Set(all.map((l) => l.accountId)).size !== all.length) return ENTRY_ERROR.duplicate;
  if (linesTotal(debits) !== linesTotal(credits)) return ENTRY_ERROR.unbalanced;
  return null;
}

export type DraftResult =
  | { ok: true; fields: Omit<JournalEntry, 'id'> }
  | { ok: false; error: string };

/** Parse form input into journal fields; the only place entry rules are enforced. */
export function parseDraft(book: Book, draft: JournalDraft): DraftResult {
  const lines = (rows: readonly DraftLine[]): JournalLine[] =>
    rows
      .filter((r) => r.accountId !== '' || r.amount.trim() !== '')
      .map((r) => ({ accountId: r.accountId as AccountId, amount: r.amount.trim() === '' ? NaN : Number(r.amount) }));
  const debits = lines(draft.debits);
  const credits = lines(draft.credits);
  const error = entryError(new Set(book.accounts.map((a) => a.id)), debits, credits);
  return error ? { ok: false, error } : { ok: true, fields: { debits, credits, description: draft.description.trim() } };
}

// ---------- Opening balances ----------

/** Raw opening-balance input, one list per side (the side decides which categories are offered). */
export interface OpeningDraft {
  readonly debits: readonly DraftLine[];
  readonly credits: readonly DraftLine[];
}

export const OPENING_ERROR = {
  account: '科目を選択してください（借方は資産、貸方は負債・純資産）',
  amount: '金額は0以外の整数で入力してください',
  duplicate: '同じ科目は1回だけ指定できます',
  unbalanced: '借方合計（資産）と貸方合計（負債・純資産）が一致しません',
} as const;

/** The side an opening line's category lands on, or null for a P/L account. */
export const openingSide = (category: CategoryKey): Side | null =>
  OPENING_CATEGORIES.debit.includes(category) ? 'debit' : OPENING_CATEGORIES.credit.includes(category) ? 'credit' : null;

export const TRIAL_ERROR = {
  account: '金額を入れた行の科目を選択してください',
  amount: '金額は1以上の整数で入力してください',
  bothSides: '1つの行には借方か貸方のどちらか一方だけ入力してください',
  duplicate: '同じ科目は1回だけ指定できます',
  unbalanced: '借方合計と貸方合計が一致しません',
} as const;

/**
 * The rules the starting balances obey, for form input and stored data alike. Null when they do.
 * Normal mode (開始残高) takes B/S accounts only; closing mode (前T/B) takes any account.
 * Either way the amounts are home-side positive and must balance.
 */
export function openingError(
  accounts: ReadonlyMap<string, Account>,
  lines: readonly { accountId: string; amount: number }[],
  mode: Mode = 'normal',
): string | null {
  const messages = mode === 'normal' ? OPENING_ERROR : TRIAL_ERROR;
  const found = lines.map((l) => accounts.get(l.accountId));
  if (found.some((a) => !a || (mode === 'normal' && openingSide(a.category) === null))) return messages.account;
  if (lines.some((l) => !Number.isInteger(l.amount) || l.amount === 0)) return messages.amount;
  if (new Set(lines.map((l) => l.accountId)).size !== lines.length) return messages.duplicate;
  if (lines.reduce((s, l, i) => s + debitPositive(found[i]!.category, l.amount), 0) !== 0) return messages.unbalanced;
  return null;
}

export type OpeningResult = { ok: true; lines: OpeningLine[] } | { ok: false; error: string };

/** Parse the opening-balance form. Each side only takes its own categories; blank rows are ignored. */
export function parseOpening(book: Book, draft: OpeningDraft): OpeningResult {
  const byId = new Map(book.accounts.map((a) => [a.id as string, a]));
  const lines = (rows: readonly DraftLine[], side: Side): OpeningLine[] =>
    rows
      .filter((r) => r.accountId !== '' || r.amount.trim() !== '')
      .map((r) => {
        const a = byId.get(r.accountId);
        // An account on the wrong side reads as unknown, so it fails the account rule.
        const accountId = (a && openingSide(a.category) === side ? r.accountId : '') as AccountId;
        return { accountId, amount: r.amount.trim() === '' ? NaN : Number(r.amount) };
      });
  const all = [...lines(draft.debits, 'debit'), ...lines(draft.credits, 'credit')];
  const error = openingError(byId, all);
  return error ? { ok: false, error } : { ok: true, lines: all };
}

// ---------- Pre-adjustment trial balance (前T/B, closing mode) ----------

/** One row of the 前T/B form: an amount on at most one side. Blank rows are ignored. */
export interface TrialDraftRow {
  readonly accountId: string;
  readonly debit: string;
  readonly credit: string;
}

/** Parse the 前T/B form into opening lines (home-side positive), keeping the row order. */
export function parseTrial(book: Book, rows: readonly TrialDraftRow[]): OpeningResult {
  const byId = new Map(book.accounts.map((a) => [a.id as string, a]));
  const filled = rows.filter((r) => r.accountId !== '' || r.debit.trim() !== '' || r.credit.trim() !== '');
  if (filled.some((r) => r.debit.trim() !== '' && r.credit.trim() !== '')) return { ok: false, error: TRIAL_ERROR.bothSides };
  if (filled.some((r) => !byId.has(r.accountId))) return { ok: false, error: TRIAL_ERROR.account };
  const amounts = filled.map((r) => {
    const side: Side = r.credit.trim() !== '' ? 'credit' : 'debit';
    const text = (side === 'debit' ? r.debit : r.credit).trim();
    return { side, amount: text === '' ? NaN : Number(text) };
  });
  if (amounts.some((a) => !Number.isInteger(a.amount) || a.amount < 1)) return { ok: false, error: TRIAL_ERROR.amount };
  const lines: OpeningLine[] = filled.map((r, i) => {
    const { side, amount } = amounts[i]!;
    const home = CATEGORY[byId.get(r.accountId)!.category].home;
    return { accountId: r.accountId as AccountId, amount: side === home ? amount : -amount };
  });
  const error = openingError(byId, lines, 'closing');
  return error ? { ok: false, error } : { ok: true, lines: cashOverShortAfterCash(lines) };
}
