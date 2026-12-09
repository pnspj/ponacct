// Boundary between the app and untrusted serialized data (localStorage today,
// file import later). Everything past `parseSaved` is trusted.

import { z } from 'zod';
import { CATEGORY_KEYS } from './categories';
import type { Account, AccountId, Book, JournalEntry, JournalId } from './types';

export const STORAGE_KEY = 'ponacct:v1';

/** Result-pane pages, in the order the books are made. */
export const PAGE_KEYS = ['balance', 'ledger', 'trial', 'pl', 'bs'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

/** Screen state kept across reloads (not exported with the book). */
export interface View {
  readonly page: PageKey;
  /** The account open in the general ledger; null = pick the first used one. */
  readonly ledgerAccountId: AccountId | null;
  /** Journal history order. */
  readonly historyNewestFirst: boolean;
}

export const DEFAULT_VIEW: View = { page: 'balance', ledgerAccountId: null, historyNewestFirst: true };

export interface Saved {
  readonly book: Book;
  readonly view: View;
}

const accountSchema = z.object({
  id: z.string(),
  name: z.string().refine((s) => s.trim() !== ''),
  category: z.enum(CATEGORY_KEYS),
  order: z.number().finite(),
});

const journalSchema = z.object({
  id: z.string(),
  debitAccountId: z.string(),
  creditAccountId: z.string(),
  amount: z.number().int().positive(),
  description: z.string().catch(''),
});

const savedSchema = z.object({
  accounts: z.array(z.unknown()),
  journals: z.array(z.unknown()),
  view: z.unknown().optional(),
});

const viewSchema = z.object({
  page: z.enum(PAGE_KEYS).catch(DEFAULT_VIEW.page),
  ledgerAccountId: z.string().nullable().catch(null),
  historyNewestFirst: z.boolean().catch(DEFAULT_VIEW.historyNewestFirst),
});

/** Keep the items that parse; drop the rest individually instead of rejecting the whole file. */
const keepValid = <T>(schema: z.ZodType<T>, items: readonly unknown[]): T[] =>
  items.flatMap((item) => {
    const r = schema.safeParse(item);
    return r.success ? [r.data] : [];
  });

export function parseSaved(raw: unknown): Saved | null {
  const top = savedSchema.safeParse(raw);
  if (!top.success) return null;
  const accounts: Account[] = keepValid(accountSchema, top.data.accounts).map(
    ({ id, name, category, order }) => ({ id: id as AccountId, name, category, order }),
  );
  const ids = new Set<string>(accounts.map((a) => a.id));
  const journals: JournalEntry[] = keepValid(journalSchema, top.data.journals)
    .filter((j) => ids.has(j.debitAccountId) && ids.has(j.creditAccountId) && j.debitAccountId !== j.creditAccountId)
    .map((j) => ({
      id: j.id as JournalId,
      debitAccountId: j.debitAccountId as AccountId,
      creditAccountId: j.creditAccountId as AccountId,
      amount: j.amount,
      description: j.description,
    }));
  const v = viewSchema.safeParse(top.data.view);
  const view: View = v.success
    ? {
        ...v.data,
        ledgerAccountId: v.data.ledgerAccountId !== null && ids.has(v.data.ledgerAccountId) ? (v.data.ledgerAccountId as AccountId) : null,
      }
    : DEFAULT_VIEW;
  return { book: { accounts, journals }, view };
}

/** v0.1 layout ({ accounts, journals } at the top level) plus `view`. v0.1's `tab` is read and ignored. */
export const serialize = ({ book, view }: Saved): string =>
  JSON.stringify({ accounts: book.accounts, journals: book.journals, view });

/** Export file: the book alone, in the same layout, so it reads back through the same checks. */
export const exportBook = (book: Book): string =>
  JSON.stringify({ app: 'ponacct', accounts: book.accounts, journals: book.journals }, null, 2);

/** Parse an export file. Null when it is not JSON or has no accounts/journals arrays. */
export function importBook(text: string): Book | null {
  try {
    return parseSaved(JSON.parse(text))?.book ?? null;
  } catch {
    return null;
  }
}

export function loadSaved(storage: Pick<Storage, 'getItem'>): Saved | null {
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text == null ? null : parseSaved(JSON.parse(text));
  } catch {
    return null;
  }
}

export function save(storage: Pick<Storage, 'setItem'>, saved: Saved): void {
  try {
    storage.setItem(STORAGE_KEY, serialize(saved));
  } catch {
    // Storage unavailable or full: keep running in memory.
  }
}
