// All changes to a Book go through this reducer, so they stay pure and testable.

import { CATEGORIES, type CategoryKey } from './categories';
import { accountsIn, isAccountUsed, linesTotal } from './ledger';
import type { Account, AccountId, Book, JournalEntry, JournalId, JournalLine } from './types';

const PRESET: Record<CategoryKey, readonly string[]> = {
  asset: ['現金', '普通預金', '売掛金', '商品', '前払費用', '備品'],
  liability: ['買掛金', '未払金', '借入金', '前受金', '預り金'],
  equity: ['資本金', '繰越利益剰余金'],
  revenue: ['売上', '受取利息', '受取手数料', '雑収入'],
  expense: ['仕入', '給料', '旅費交通費', '通信費', '消耗品費', '水道光熱費', '支払家賃', '支払利息'],
};

/** The initial chart of accounts. Ids acc_1..acc_25 match data saved by v0.1. */
export function presetBook(): Book {
  let n = 0;
  return {
    accounts: CATEGORIES.flatMap(({ key }) =>
      PRESET[key].map((name, i) => ({ id: `acc_${++n}` as AccountId, name, category: key, order: i + 1 })),
    ),
    journals: [],
  };
}

export type BookAction =
  | { type: 'journal/add'; entry: JournalEntry }
  | { type: 'journal/update'; entry: JournalEntry }
  | { type: 'journal/delete'; id: JournalId }
  | { type: 'account/add'; id: AccountId; name: string; category: CategoryKey }
  | { type: 'account/rename'; id: AccountId; name: string }
  | { type: 'account/move'; id: AccountId; delta: -1 | 1 }
  | { type: 'account/delete'; id: AccountId }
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
      if (!name) return book;
      return { ...book, accounts: book.accounts.map((a) => (a.id === action.id ? { ...a, name } : a)) };
    }
    case 'account/move': {
      const target = book.accounts.find((a) => a.id === action.id);
      if (!target) return book;
      const rows = accountsIn(book.accounts, target.category);
      const neighbor = rows[rows.indexOf(target) + action.delta];
      if (!neighbor) return book;
      const swapped = new Map([[target.id, neighbor.order], [neighbor.id, target.order]]);
      return { ...book, accounts: book.accounts.map((a) => (swapped.has(a.id) ? { ...a, order: swapped.get(a.id)! } : a)) };
    }
    case 'account/delete': {
      const target = book.accounts.find((a) => a.id === action.id);
      if (!target || isAccountUsed(book, action.id)) return book;
      return { ...book, accounts: renumber(book.accounts.filter((a) => a.id !== action.id), target.category) };
    }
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
