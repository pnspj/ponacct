// Boundary between the app and untrusted serialized data (localStorage today,
// file import later). Everything past `parseSaved` is trusted.

import { z } from 'zod';
import { cashOverShortAfterCash, entryError, openingError } from './book';
import { CATEGORY_KEYS } from './categories';
import { accountsIn } from './ledger';
import { CASH_ID, CASH_OVER_SHORT_ID, CASH_OVER_SHORT_NAME, MODES, RETAINED_EARNINGS_ID, RETAINED_EARNINGS_NAME, type Account, type AccountId, type Book, type JournalEntry, type Mode, type OpeningLine } from './types';

/** Each mode's working book lives under its own key; normal mode keeps the v0.1 key. */
export const STORAGE_KEYS: Record<Mode, string> = { normal: 'ponacct:v1', closing: 'ponacct:closing' };
/** The mode the app was last in. */
export const MODE_KEY = 'ponacct:mode';

/** Every result-pane page; each mode offers some of them (MODE_PAGES). */
export const PAGE_KEYS = ['balance', 'ledger', 'trial', 'pretrial', 'posttrial', 'worksheet', 'pl', 'bs'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

/** A mode's pages: overview pages set apart, then the main flow in the order the books are made. */
export const MODE_PAGES: Record<Mode, { readonly extra: readonly PageKey[]; readonly flow: readonly PageKey[] }> = {
  normal: { extra: ['balance'], flow: ['ledger', 'trial', 'pl', 'bs'] },
  closing: { extra: ['balance', 'ledger'], flow: ['pretrial', 'worksheet', 'posttrial', 'pl', 'bs'] },
};

/** Paging order: overview pages first, then the flow. */
export const pagesOf = (mode: Mode): readonly PageKey[] => [...MODE_PAGES[mode].extra, ...MODE_PAGES[mode].flow];

/** What the left pane shows in closing mode: the adjusting entries, or the 前T/B to compare against. */
export const LEFT_PANES = ['journal', 'pretrial'] as const;
export type LeftPane = (typeof LEFT_PANES)[number];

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
  /** Closing mode only: what the left pane shows. */
  readonly leftPane: LeftPane;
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
  leftPane: 'journal',
};

/** Closing mode opens on the 前T/B, the starting point of the problem. */
export const defaultView = (mode: Mode): View => (mode === 'normal' ? DEFAULT_VIEW : { ...DEFAULT_VIEW, page: 'pretrial' });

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
  title: z.unknown().optional(),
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
  leftPane: z.enum(LEFT_PANES).catch(DEFAULT_VIEW.leftPane),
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

/**
 * Closing mode always has 現金過不足 under its fixed id and name, as an asset, and the assets start with
 * 現金, then 現金過不足 (see isPinnedAccount). Books saved before that are brought into line; the
 * other assets keep their relative order.
 */
function withCashOverShort(accounts: Account[]): Account[] {
  const found = accounts.find((a) => a.id === CASH_OVER_SHORT_ID);
  const fixed: Account[] = found
    ? accounts.map((a) => (a === found ? { ...a, name: CASH_OVER_SHORT_NAME, category: 'asset' } : a))
    : [...accounts, { id: CASH_OVER_SHORT_ID, name: CASH_OVER_SHORT_NAME, category: 'asset', order: 0 }];
  const head: readonly string[] = [CASH_ID, CASH_OVER_SHORT_ID];
  const assets = accountsIn(fixed, 'asset');
  const ordered = [...head.flatMap((id) => assets.filter((a) => a.id === id)), ...assets.filter((a) => !head.includes(a.id))];
  const order = new Map(ordered.map((a, i) => [a.id, i + 1]));
  return fixed.map((a) => (order.has(a.id) ? { ...a, order: order.get(a.id)! } : a));
}

/** Keep the items that parse; drop the rest individually instead of rejecting the whole file. */
const keepValid = <T>(schema: z.ZodType<T>, items: readonly unknown[]): T[] =>
  items.flatMap((item) => {
    const r = schema.safeParse(item);
    return r.success ? [r.data] : [];
  });

/** A saved book of the given mode; the mode decides which accounts the starting balances may use and which pages exist. */
export function parseSaved(raw: unknown, mode: Mode = 'normal'): Saved | null {
  const top = savedSchema.safeParse(raw);
  if (!top.success) return null;
  const parsed: Account[] = withRetainedEarnings(
    keepValid(accountSchema, top.data.accounts).map(({ id, name, category, order }) => ({ id: id as AccountId, name, category, order })),
  );
  const accounts = mode === 'closing' ? withCashOverShort(parsed) : parsed;
  const ids = new Set<string>(accounts.map((a) => a.id));
  const journals: JournalEntry[] = keepValid(journalSchema, top.data.journals)
    .filter((j) => entryError(ids, j.debits, j.credits) === null)
    // Checked just above: every account id is known, so the brands hold.
    .map((j) => j as unknown as JournalEntry);
  // All or nothing: dropping single lines would leave the opening balance unbalanced.
  const o = openingSchema.safeParse(top.data.opening);
  const opening: OpeningLine[] =
    o.success && openingError(new Map(accounts.map((a) => [a.id, a])), o.data, mode) === null
      ? mode === 'closing'
        ? cashOverShortAfterCash(o.data as OpeningLine[])
        : (o.data as OpeningLine[])
      : [];
  const v = viewSchema.safeParse(top.data.view);
  const fallback = defaultView(mode);
  const view: View = v.success
    ? {
        ...v.data,
        page: pagesOf(mode).includes(v.data.page) ? v.data.page : fallback.page,
        ledgerAccountId: v.data.ledgerAccountId !== null && ids.has(v.data.ledgerAccountId) ? (v.data.ledgerAccountId as AccountId) : null,
      }
    : fallback;
  // Not cut to TITLE_MAX: a longer memo from older data stays whole and the header abbreviates it.
  const title = typeof top.data.title === 'string' ? top.data.title.trim() : '';
  return { book: { title, accounts, journals, opening }, view };
}

/** v0.1 layout ({ accounts, journals } at the top level) plus `title`, `opening` and `view`. v0.1's `tab` is read and ignored; journals are written in the v0.6 line form. */
export const serialize = ({ book, view }: Saved): string =>
  JSON.stringify({ title: book.title, accounts: book.accounts, journals: book.journals, opening: book.opening, view });

// ---------- Save slots ----------

/** Save slots live under their own key, apart from the working book. */
export const SLOTS_KEY = 'ponacct:slots';
export const SLOT_COUNT = 5;

/** A book put aside, to switch between pieces of work. Its memo is the book's title. */
export interface Slot {
  readonly mode: Mode;
  /** ISO 8601. */
  readonly savedAt: string;
  readonly book: Book;
}

/** Always SLOT_COUNT long; null is an empty slot. */
export type Slots = readonly (Slot | null)[];

export const EMPTY_SLOTS: Slots = Array<null>(SLOT_COUNT).fill(null);

const slotSchema = z.object({
  // Slots from before the closing mode (v0.9) are normal-mode books.
  mode: z.enum(MODES).catch('normal'),
  // Slots from before the data name (v1.1) kept the memo beside the book; it becomes the book's title.
  memo: z.string().catch(''),
  savedAt: z.string().refine((s) => !Number.isNaN(Date.parse(s))),
  book: z.unknown(),
});

/** Each slot is checked like the working book; one that does not read becomes empty, the others stay. */
export function parseSlots(raw: unknown): Slots {
  const items = Array.isArray(raw) ? raw : [];
  return EMPTY_SLOTS.map((_, i) => {
    const r = slotSchema.safeParse(items[i]);
    if (!r.success) return null;
    const raw = r.data.book;
    const titled = typeof raw === 'object' && raw !== null && !('title' in raw) ? { ...raw, title: r.data.memo } : raw;
    const book = parseSaved(titled, r.data.mode)?.book;
    return book ? { mode: r.data.mode, savedAt: r.data.savedAt, book } : null;
  });
}

const bookJson = (book: Book) => ({ title: book.title, accounts: book.accounts, journals: book.journals, opening: book.opening });
const slotsJson = (slots: Slots) => slots.map((s) => s && { mode: s.mode, savedAt: s.savedAt, book: bookJson(s.book) });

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

/** Both modes' working books and the mode in use. */
export interface Workspace {
  readonly mode: Mode;
  readonly books: Readonly<Record<Mode, Book>>;
}

/**
 * Export file, version 3: both modes' books in the saved layout (so they read back through the same checks),
 * the mode in use and the save slots. Version 2 had one book at the top level plus slots; version 1 had no slots.
 */
export const exportFile = (ws: Workspace, slots: Slots): string =>
  JSON.stringify(
    {
      app: 'ponacct',
      version: 3,
      mode: ws.mode,
      books: { normal: bookJson(ws.books.normal), closing: bookJson(ws.books.closing) },
      slots: slotsJson(slots),
    },
    null,
    2,
  );

export interface Imported {
  /** A version 1–2 file has only a normal-mode book; the closing-mode book in the browser is kept. */
  readonly books: { readonly normal: Book; readonly closing?: Book };
  /** The mode to switch to; null for files from before the closing mode. */
  readonly mode: Mode | null;
  /** Null for a file without save slots (version 1): the slots in the browser are kept. */
  readonly slots: Slots | null;
}

const v3Schema = z.object({
  version: z.literal(3),
  mode: z.enum(MODES).catch('normal'),
  books: z.object({ normal: z.unknown(), closing: z.unknown() }),
});

/** Parse an export file. Null when it is not JSON or a book has no accounts/journals arrays. */
export function importFile(text: string): Imported | null {
  try {
    const raw: unknown = JSON.parse(text);
    const slots = typeof raw === 'object' && raw !== null && 'slots' in raw ? parseSlots(raw.slots) : null;
    const v3 = v3Schema.safeParse(raw);
    if (v3.success) {
      const normal = parseSaved(v3.data.books.normal, 'normal')?.book;
      const closing = parseSaved(v3.data.books.closing, 'closing')?.book;
      return normal && closing ? { books: { normal, closing }, mode: v3.data.mode, slots } : null;
    }
    const book = parseSaved(raw)?.book;
    return book ? { books: { normal: book }, mode: null, slots } : null;
  } catch {
    return null;
  }
}

export function loadSaved(storage: Pick<Storage, 'getItem'>, mode: Mode = 'normal'): Saved | null {
  try {
    const text = storage.getItem(STORAGE_KEYS[mode]);
    return text == null ? null : parseSaved(JSON.parse(text), mode);
  } catch {
    return null;
  }
}

export function save(storage: Pick<Storage, 'setItem'>, saved: Saved, mode: Mode = 'normal'): void {
  try {
    storage.setItem(STORAGE_KEYS[mode], serialize(saved));
  } catch {
    // Storage unavailable or full: keep running in memory.
  }
}

export function loadMode(storage: Pick<Storage, 'getItem'>): Mode {
  try {
    const m = storage.getItem(MODE_KEY);
    return (MODES as readonly (string | null)[]).includes(m) ? (m as Mode) : 'normal';
  } catch {
    return 'normal';
  }
}

export function saveMode(storage: Pick<Storage, 'setItem'>, mode: Mode): void {
  try {
    storage.setItem(MODE_KEY, mode);
  } catch {
    // Storage unavailable: keep running in memory.
  }
}

/** Set once the first-visit welcome has been answered (or the guide opened), so it never shows again. */
export const WELCOME_KEY = 'ponacct:welcomed';

/** Whether the welcome was already seen. If storage cannot be read, say yes: it could never be remembered anyway. */
export function loadWelcomed(storage: Pick<Storage, 'getItem'>): boolean {
  try {
    return storage.getItem(WELCOME_KEY) !== null;
  } catch {
    return true;
  }
}

export function saveWelcomed(storage: Pick<Storage, 'setItem'>): void {
  try {
    storage.setItem(WELCOME_KEY, '1');
  } catch {
    // Storage unavailable: keep running in memory.
  }
}
