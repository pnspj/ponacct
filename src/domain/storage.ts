// Boundary between the app and untrusted serialized data (localStorage today,
// file import later). Everything past `parseSaved` is trusted.

import { z } from 'zod';
import { entryError, openingError } from './book';
import { CATEGORY_KEYS } from './categories';
import { accountsIn } from './ledger';
import { RETAINED_EARNINGS_ID, RETAINED_EARNINGS_NAME, type Account, type AccountId, type Book, type JournalEntry, type OpeningLine } from './types';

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
  /** The new-entry form is in compound mode. */
  readonly compoundForm: boolean;
  /** General-ledger layout: 標準式 (T account) or 残高式 (running balance). */
  readonly ledgerStyle: LedgerStyle;
}

export const LEDGER_STYLES = ['standard', 'balance'] as const;
export type LedgerStyle = (typeof LEDGER_STYLES)[number];

export const DEFAULT_VIEW: View = {
  page: 'balance',
  ledgerAccountId: null,
  historyNewestFirst: true,
  compoundForm: false,
  // 標準式 is what bookkeeping exams draw.
  ledgerStyle: 'standard',
};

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

const lineSchema = z.object({ accountId: z.string(), amount: z.number() });

const journalSchema = z.union([
  z.object({
    id: z.string(),
    debits: z.array(lineSchema),
    credits: z.array(lineSchema),
    description: z.string().catch(''),
  }),
  // Before compound entries (up to v0.5): one account and one amount per side.
  z
    .object({
      id: z.string(),
      debitAccountId: z.string(),
      creditAccountId: z.string(),
      amount: z.number(),
      description: z.string().catch(''),
    })
    .transform(({ id, debitAccountId, creditAccountId, amount, description }) => ({
      id,
      debits: [{ accountId: debitAccountId, amount }],
      credits: [{ accountId: creditAccountId, amount }],
      description,
    })),
]);

const savedSchema = z.object({
  accounts: z.array(z.unknown()),
  journals: z.array(z.unknown()),
  opening: z.unknown().optional(),
  view: z.unknown().optional(),
});

const viewSchema = z.object({
  page: z.enum(PAGE_KEYS).catch(DEFAULT_VIEW.page),
  ledgerAccountId: z.string().nullable().catch(null),
  historyNewestFirst: z.boolean().catch(DEFAULT_VIEW.historyNewestFirst),
  compoundForm: z.boolean().catch(DEFAULT_VIEW.compoundForm),
  ledgerStyle: z.enum(LEDGER_STYLES).catch(DEFAULT_VIEW.ledgerStyle),
});

const openingSchema = z.array(z.object({ accountId: z.string(), amount: z.number() }));

/** 繰越利益剰余金 must exist under its fixed id and name: put it back if it was deleted or renamed (or edited in a file). */
function withRetainedEarnings(accounts: Account[]): Account[] {
  const found = accounts.find((a) => a.id === RETAINED_EARNINGS_ID);
  if (found?.category === 'equity') return accounts.map((a) => (a === found ? { ...a, name: RETAINED_EARNINGS_NAME } : a));
  const rest = accounts.filter((a) => a.id !== RETAINED_EARNINGS_ID);
  const order = Math.max(0, ...accountsIn(rest, 'equity').map((a) => a.order)) + 1;
  return [...rest, { id: RETAINED_EARNINGS_ID, name: RETAINED_EARNINGS_NAME, category: 'equity', order }];
}

/** Keep the items that parse; drop the rest individually instead of rejecting the whole file. */
const keepValid = <T>(schema: z.ZodType<T>, items: readonly unknown[]): T[] =>
  items.flatMap((item) => {
    const r = schema.safeParse(item);
    return r.success ? [r.data] : [];
  });

export function parseSaved(raw: unknown): Saved | null {
  const top = savedSchema.safeParse(raw);
  if (!top.success) return null;
  const accounts: Account[] = withRetainedEarnings(
    keepValid(accountSchema, top.data.accounts).map(({ id, name, category, order }) => ({ id: id as AccountId, name, category, order })),
  );
  const ids = new Set<string>(accounts.map((a) => a.id));
  const journals: JournalEntry[] = keepValid(journalSchema, top.data.journals)
    .filter((j) => entryError(ids, j.debits, j.credits) === null)
    // Checked just above: every account id is known, so the brands hold.
    .map((j) => j as unknown as JournalEntry);
  // All or nothing: dropping single lines would leave the opening balance unbalanced.
  const o = openingSchema.safeParse(top.data.opening);
  const opening: OpeningLine[] =
    o.success && openingError(new Map(accounts.map((a) => [a.id, a])), o.data) === null ? (o.data as OpeningLine[]) : [];
  const v = viewSchema.safeParse(top.data.view);
  const view: View = v.success
    ? {
        ...v.data,
        ledgerAccountId: v.data.ledgerAccountId !== null && ids.has(v.data.ledgerAccountId) ? (v.data.ledgerAccountId as AccountId) : null,
      }
    : DEFAULT_VIEW;
  return { book: { accounts, journals, opening }, view };
}

/** v0.1 layout ({ accounts, journals } at the top level) plus `opening` and `view`. v0.1's `tab` is read and ignored; journals are written in the v0.6 line form. */
export const serialize = ({ book, view }: Saved): string =>
  JSON.stringify({ accounts: book.accounts, journals: book.journals, opening: book.opening, view });

// ---------- Save slots ----------

/** Save slots live under their own key, apart from the working book. */
export const SLOTS_KEY = 'ponacct:slots';
export const SLOT_COUNT = 5;

/** A book put aside under a memo, to switch between pieces of work. */
export interface Slot {
  readonly memo: string;
  /** ISO 8601. */
  readonly savedAt: string;
  readonly book: Book;
}

/** Always SLOT_COUNT long; null is an empty slot. */
export type Slots = readonly (Slot | null)[];

export const EMPTY_SLOTS: Slots = Array<null>(SLOT_COUNT).fill(null);

const slotSchema = z.object({
  memo: z.string().catch(''),
  savedAt: z.string().refine((s) => !Number.isNaN(Date.parse(s))),
  book: z.unknown(),
});

/** Each slot is checked like the working book; one that does not read becomes empty, the others stay. */
export function parseSlots(raw: unknown): Slots {
  const items = Array.isArray(raw) ? raw : [];
  return EMPTY_SLOTS.map((_, i) => {
    const r = slotSchema.safeParse(items[i]);
    const book = r.success ? parseSaved(r.data.book)?.book : undefined;
    return r.success && book ? { memo: r.data.memo, savedAt: r.data.savedAt, book } : null;
  });
}

const bookJson = (book: Book) => ({ accounts: book.accounts, journals: book.journals, opening: book.opening });
const slotsJson = (slots: Slots) => slots.map((s) => s && { memo: s.memo, savedAt: s.savedAt, book: bookJson(s.book) });

export function loadSlots(storage: Pick<Storage, 'getItem'>): Slots {
  try {
    const text = storage.getItem(SLOTS_KEY);
    return text == null ? EMPTY_SLOTS : parseSlots(JSON.parse(text));
  } catch {
    return EMPTY_SLOTS;
  }
}

export function saveSlots(storage: Pick<Storage, 'setItem'>, slots: Slots): void {
  try {
    storage.setItem(SLOTS_KEY, JSON.stringify(slotsJson(slots)));
  } catch {
    // Storage unavailable or full: keep running in memory.
  }
}

// ---------- Export file ----------

/**
 * Export file: the working book in the saved layout (so it reads back through the same checks) plus the save slots.
 * Version 1 files (before save slots) are the same without `version` and `slots`.
 */
export const exportFile = (book: Book, slots: Slots): string =>
  JSON.stringify({ app: 'ponacct', version: 2, ...bookJson(book), slots: slotsJson(slots) }, null, 2);

export interface Imported {
  readonly book: Book;
  /** Null for a file without save slots (version 1): the slots in the browser are kept. */
  readonly slots: Slots | null;
}

/** Parse an export file. Null when it is not JSON or has no accounts/journals arrays; files without `opening` have none. */
export function importFile(text: string): Imported | null {
  try {
    const raw: unknown = JSON.parse(text);
    const book = parseSaved(raw)?.book;
    if (!book) return null;
    const slots = typeof raw === 'object' && raw !== null && 'slots' in raw ? parseSlots(raw.slots) : null;
    return { book, slots };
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
