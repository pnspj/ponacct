// Boundary between the app and untrusted serialized data (localStorage today,
// file import later). Everything past `parseSaved` is trusted.

import { z } from 'zod';
import { CATEGORY_KEYS } from './categories';
import type { Account, AccountId, Book, JournalEntry, JournalId } from './types';

export const STORAGE_KEY = 'ponacct:v1';

export type Tab = 'journal' | 'accounts';

export interface Saved {
  readonly book: Book;
  readonly tab: Tab;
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
  tab: z.unknown().optional(),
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
  return { book: { accounts, journals }, tab: top.data.tab === 'accounts' ? 'accounts' : 'journal' };
}

/** v0.1 layout: { accounts, journals, tab } at the top level. Kept so saved data survives upgrades. */
export const serialize = ({ book, tab }: Saved): string =>
  JSON.stringify({ accounts: book.accounts, journals: book.journals, tab });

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
