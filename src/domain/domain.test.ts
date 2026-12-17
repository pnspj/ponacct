import { describe, expect, it } from 'vitest';
import { bookReducer, ENTRY_ERROR, OPENING_ERROR, parseDraft, parseOpening, parseTrial, presetBook, TRIAL_ERROR, type BookAction, type JournalDraft, type TrialDraftRow } from './book';
import { accountsIn, balances, sideTotal, summarize } from './ledger';
import { cashOverShortLeft, generalLedger, balanceSheet, incomeStatement, postTrial, preTrial, trialBalance, usedAccounts, worksheet } from './reports';
import { SAMPLES } from './samples';
import { DEFAULT_VIEW, defaultView, EMPTY_SLOTS, exportFile, importFile, loadMode, loadSaved, loadSlots, loadWelcomed, parseSaved, parseSlots, save, saveMode, saveSlots, saveWelcomed, serialize, SLOTS_KEY, STORAGE_KEYS, WELCOME_KEY } from './storage';
import { CASH_OVER_SHORT_ID, RETAINED_EARNINGS_ID, type Account, type AccountId, type Book, type JournalEntry, type JournalId, type Mode } from './types';

const idOf = (book: Book, name: string): AccountId => {
  const a = book.accounts.find((x) => x.name === name);
  if (!a) throw new Error(`no account ${name}`);
  return a.id;
};

let n = 0;
const entry = (book: Book, debit: string, credit: string, amount: number, description = ''): JournalEntry => ({
  id: `jrn_t${++n}` as JournalId,
  debits: [{ accountId: idOf(book, debit), amount }],
  credits: [{ accountId: idOf(book, credit), amount }],
  description,
});

/** A compound entry from [account name, amount] pairs. */
const compound = (book: Book, debits: [string, number][], credits: [string, number][], description = ''): JournalEntry => ({
  id: `jrn_t${++n}` as JournalId,
  debits: debits.map(([name, amount]) => ({ accountId: idOf(book, name), amount })),
  credits: credits.map(([name, amount]) => ({ accountId: idOf(book, name), amount })),
  description,
});

const apply = (book: Book, ...actions: BookAction[]) => actions.reduce(bookReducer, book);

/** A book written to an export file and read back. */
const roundTrip = (book: Book) =>
  importFile(exportFile({ mode: 'normal', books: { normal: book, closing: presetBook('closing') } }, EMPTY_SLOTS))?.books.normal;

const counterName = (c: Account | 'various' | 'opening') => (c === 'various' ? '諸口' : c === 'opening' ? '前期繰越' : c.name);

const sample = (): Book => {
  const b = presetBook();
  return apply(
    b,
    { type: 'journal/add', entry: entry(b, '現金', '資本金', 10000) },
    { type: 'journal/add', entry: entry(b, '現金', '買掛金', 5000) },
    { type: 'journal/add', entry: entry(b, '旅費交通費', '現金', 1000) },
  );
};

describe('preset', () => {
  it('has 25 accounts with v0.1-compatible ids', () => {
    const b = presetBook();
    expect(b.accounts).toHaveLength(25);
    expect(b.accounts[0]).toMatchObject({ id: 'acc_1', name: '現金', category: 'asset', order: 1 });
    expect(b.accounts.at(-1)).toMatchObject({ id: 'acc_25', name: '支払利息', category: 'expense', order: 8 });
  });
});

describe('balances', () => {
  it('signs postings by home side and keeps both sides equal', () => {
    const b = sample();
    const bal = balances(b);
    expect(bal.get(idOf(b, '現金'))).toBe(14000);
    expect(bal.get(idOf(b, '旅費交通費'))).toBe(1000);
    expect(bal.get(idOf(b, '買掛金'))).toBe(5000);
    const s = summarize(b);
    expect(sideTotal(s, 'debit')).toBe(15000);
    expect(sideTotal(s, 'credit')).toBe(15000);
    expect(s.revenue.items).toHaveLength(0);
  });

  it('shows a balance that crossed zero as negative', () => {
    const b = presetBook();
    const next = bookReducer(b, { type: 'journal/add', entry: entry(b, '消耗品費', '現金', 300) });
    expect(balances(next).get(idOf(b, '現金'))).toBe(-300);
    expect(sideTotal(summarize(next), 'debit')).toBe(sideTotal(summarize(next), 'credit'));
  });
});

describe('bookReducer', () => {
  it('updates and deletes journals', () => {
    const b = sample();
    const last = b.journals.at(-1)!;
    const updated = bookReducer(b, { type: 'journal/update', entry: { ...last, debits: [{ accountId: idOf(b, '通信費'), amount: 2500 }], credits: [{ ...last.credits[0]!, amount: 2500 }] } });
    expect(balances(updated).get(idOf(b, '通信費'))).toBe(2500);
    expect(balances(updated).get(idOf(b, '旅費交通費'))).toBe(0);
    const deleted = bookReducer(updated, { type: 'journal/delete', id: last.id });
    expect(deleted.journals).toHaveLength(2);
    expect(balances(deleted).get(idOf(b, '現金'))).toBe(15000);
  });

  it('adds an account at the end of its category and ignores blank names', () => {
    const b = presetBook();
    const added = bookReducer(b, { type: 'account/add', id: 'acc_x' as AccountId, name: ' 建物 ', category: 'asset' });
    expect(accountsIn(added.accounts, 'asset').at(-1)).toMatchObject({ name: '建物', order: 7 });
    expect(bookReducer(b, { type: 'account/add', id: 'acc_y' as AccountId, name: '  ', category: 'asset' })).toBe(b);
  });

  it('moves within a category and stops at the edges', () => {
    const b = presetBook();
    const moved = bookReducer(b, { type: 'account/move', id: idOf(b, '普通預金'), delta: -1 });
    expect(accountsIn(moved.accounts, 'asset').slice(0, 2).map((a) => a.name)).toEqual(['普通預金', '現金']);
    expect(bookReducer(b, { type: 'account/move', id: idOf(b, '現金'), delta: -1 })).toBe(b);
  });

  it('renames, ignoring blank names', () => {
    const b = presetBook();
    const renamed = bookReducer(b, { type: 'account/rename', id: idOf(b, '現金'), name: 'キャッシュ' });
    expect(renamed.accounts[0]!.name).toBe('キャッシュ');
    expect(bookReducer(b, { type: 'account/rename', id: idOf(b, '現金'), name: ' ' })).toBe(b);
  });

  it('refuses to delete a used account and renumbers after deleting an unused one', () => {
    const b = sample();
    expect(bookReducer(b, { type: 'account/delete', id: idOf(b, '現金') })).toBe(b);
    const deleted = bookReducer(b, { type: 'account/delete', id: idOf(b, '普通預金') });
    expect(accountsIn(deleted.accounts, 'asset').map((a) => a.order)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('parseDraft', () => {
  const b = presetBook();
  const single = (debit: string, credit: string, amount: string): JournalDraft => ({
    debits: [{ accountId: debit, amount }],
    credits: [{ accountId: credit, amount }],
    description: ' memo ',
  });
  const blank = { accountId: '', amount: '' };

  it('accepts a valid draft and trims the description', () => {
    expect(parseDraft(b, single('acc_1', 'acc_12', '100'))).toEqual({
      ok: true,
      fields: { debits: [{ accountId: 'acc_1', amount: 100 }], credits: [{ accountId: 'acc_12', amount: 100 }], description: 'memo' },
    });
  });
  it.each([
    [single('', 'acc_12', '100'), ENTRY_ERROR.account],
    [single('acc_1', 'acc_1', '100'), ENTRY_ERROR.duplicate],
    [single('acc_1', 'acc_12', '0'), ENTRY_ERROR.amount],
    [single('acc_1', 'acc_12', '1.5'), ENTRY_ERROR.amount],
    [single('acc_1', 'acc_12', ''), ENTRY_ERROR.amount],
    [single('', '', ''), ENTRY_ERROR.account],
  ])('rejects %o', (draft, error) => {
    expect(parseDraft(b, draft)).toEqual({ ok: false, error });
  });

  it('skips blank rows of a compound draft and checks the totals', () => {
    const draft: JournalDraft = {
      debits: [{ accountId: 'acc_3', amount: '11000' }, blank, blank],
      credits: [blank, { accountId: 'acc_14', amount: '10000' }, { accountId: 'acc_17', amount: '1000' }],
      description: '',
    };
    expect(parseDraft(b, draft)).toMatchObject({ ok: true, fields: { debits: [{ amount: 11000 }], credits: [{ amount: 10000 }, { amount: 1000 }] } });
    expect(parseDraft(b, { ...draft, debits: [{ accountId: 'acc_3', amount: '10000' }] })).toEqual({ ok: false, error: ENTRY_ERROR.unbalanced });
    expect(parseDraft(b, { ...draft, debits: [{ accountId: 'acc_3', amount: '11000' }, { accountId: '', amount: '5' }] })).toEqual({
      ok: false,
      error: ENTRY_ERROR.account,
    });
    expect(parseDraft(b, { ...draft, debits: [{ accountId: 'acc_14', amount: '11000' }] })).toEqual({ ok: false, error: ENTRY_ERROR.duplicate });
  });
});

describe('opening balances', () => {
  const b = presetBook();
  const row = (name: string, amount: string) => ({ accountId: name ? idOf(b, name) : '', amount });
  const blank = row('', '');

  it('parses balanced lines, allowing negatives and skipping blank rows', () => {
    const r = parseOpening(b, {
      debits: [row('現金', '60000'), row('備品', '50000'), blank],
      credits: [row('資本金', '100000'), row('繰越利益剰余金', '10000'), blank],
    });
    expect(r).toEqual({
      ok: true,
      lines: [
        { accountId: 'acc_1', amount: 60000 },
        { accountId: 'acc_6', amount: 50000 },
        { accountId: 'acc_12', amount: 100000 },
        { accountId: 'acc_13', amount: 10000 },
      ],
    });
    expect(parseOpening(b, { debits: [row('現金', '100'), row('備品', '-20')], credits: [row('資本金', '80')] }).ok).toBe(true);
    expect(parseOpening(b, { debits: [blank], credits: [blank] })).toEqual({ ok: true, lines: [] });
  });

  it('rejects wrong sides, bad amounts, duplicates and unequal totals', () => {
    const err = (debits: ReturnType<typeof row>[], credits: ReturnType<typeof row>[]) => {
      const r = parseOpening(b, { debits, credits });
      return r.ok ? null : r.error;
    };
    expect(err([row('資本金', '100')], [row('現金', '100')])).toBe(OPENING_ERROR.account);
    expect(err([row('現金', '100')], [row('売上', '100')])).toBe(OPENING_ERROR.account);
    expect(err([row('', '100')], [row('資本金', '100')])).toBe(OPENING_ERROR.account);
    expect(err([row('現金', '0')], [row('資本金', '0')])).toBe(OPENING_ERROR.amount);
    expect(err([row('現金', '1.5')], [row('資本金', '1.5')])).toBe(OPENING_ERROR.amount);
    expect(err([row('現金', '50'), row('現金', '50')], [row('資本金', '100')])).toBe(OPENING_ERROR.duplicate);
    expect(err([row('現金', '100')], [row('資本金', '90')])).toBe(OPENING_ERROR.unbalanced);
  });

  it('adds to balances and opens the ledger with 前期繰越 on the side its sign gives', () => {
    const withOpening = bookReducer(sample(), {
      type: 'opening/set',
      lines: [
        { accountId: idOf(b, '現金'), amount: 3000 },
        { accountId: idOf(b, '備品'), amount: -1000 },
        { accountId: idOf(b, '繰越利益剰余金'), amount: 2000 },
      ],
    });
    expect(balances(withOpening).get(idOf(b, '現金'))).toBe(17000);
    const cash = generalLedger(withOpening, idOf(b, '現金'))!;
    expect(cash.rows.map((r) => [r.no, r.side, counterName(r.counter), r.amount, r.balance])).toEqual([
      [null, 'debit', '前期繰越', 3000, 3000],
      [1, 'debit', '資本金', 10000, 13000],
      [2, 'debit', '買掛金', 5000, 18000],
      [3, 'credit', '旅費交通費', 1000, 17000],
    ]);
    expect(generalLedger(withOpening, idOf(b, '備品'))!.rows.map((r) => [r.side, r.amount])).toEqual([['credit', 1000]]);
    expect(usedAccounts(withOpening).map((a) => a.name)).toContain('備品');
    const t = trialBalance(withOpening);
    expect([t.debitTotal, t.creditTotal]).toEqual([19000, 19000]);
    // Opening 2,000 plus a net loss of 1,000 on one 繰越利益剰余金 line; assets are 現金 17,000 less 備品 1,000.
    const bs = balanceSheet(withOpening);
    expect(bs.equity.items.map((i) => [i.account.name, i.value])).toEqual([['資本金', 10000], ['繰越利益剰余金', 1000]]);
    expect([bs.retainedLedger, bs.netIncome, bs.equity.total]).toEqual([2000, -1000, 11000]);
    expect([bs.debitTotal, bs.creditTotal]).toEqual([16000, 16000]);
  });

  it('locks 繰越利益剰余金 and accounts used in the opening balance', () => {
    const withOpening = bookReducer(b, { type: 'opening/set', lines: [{ accountId: idOf(b, '備品'), amount: 1 }, { accountId: idOf(b, '資本金'), amount: 1 }] });
    expect(bookReducer(withOpening, { type: 'account/delete', id: idOf(b, '備品') })).toBe(withOpening);
    expect(bookReducer(b, { type: 'account/delete', id: RETAINED_EARNINGS_ID })).toBe(b);
    expect(bookReducer(b, { type: 'account/rename', id: RETAINED_EARNINGS_ID, name: '利益' })).toBe(b);
  });
});

describe('storage', () => {
  it('remembers the welcome once seen, and treats unreadable storage as seen', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(loadWelcomed(storage)).toBe(false);
    saveWelcomed(storage);
    expect(store.get(WELCOME_KEY)).toBe('1');
    expect(loadWelcomed(storage)).toBe(true);
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(loadWelcomed(broken)).toBe(true);
    expect(() => saveWelcomed(broken)).not.toThrow();
  });

  // Exactly what v0.1 (vanilla JS) wrote to localStorage.
  const v01 = {
    accounts: [
      { id: 'acc_1', name: 'キャッシュ', category: 'asset', order: 1 },
      { id: 'acc_12', name: '資本金', category: 'equity', order: 1 },
      { id: 'acc_26', name: '建物', category: 'asset', order: 2 },
    ],
    journals: [{ id: 'jrn_27', debitAccountId: 'acc_1', creditAccountId: 'acc_12', amount: 10000, description: '元入れ' }],
    tab: 'accounts',
  };

  it('reads data saved by v0.1 and writes it back with journals in the line form', () => {
    const saved = parseSaved(v01);
    // 繰越利益剰余金 had been deleted in this data, so it comes back at the end of equity.
    expect(saved?.book.accounts.map((a) => a.name)).toEqual(['キャッシュ', '資本金', '建物', '繰越利益剰余金']);
    const retained = { id: 'acc_13', name: '繰越利益剰余金', category: 'equity', order: 2 };
    expect(saved?.view).toEqual(DEFAULT_VIEW);
    const v06Journal = {
      id: 'jrn_27',
      debits: [{ accountId: 'acc_1', amount: 10000 }],
      credits: [{ accountId: 'acc_12', amount: 10000 }],
      description: '元入れ',
    };
    expect(JSON.parse(serialize(saved!))).toEqual({ title: '', accounts: [...v01.accounts, retained], journals: [v06Journal], opening: [], view: DEFAULT_VIEW });
    expect(parseSaved(JSON.parse(serialize(saved!)))).toEqual(saved);
  });

  it('keeps the result-pane view and drops a ledger account that no longer exists', () => {
    expect(parseSaved({ ...v01, view: { page: 'trial', ledgerAccountId: 'acc_12' } })?.view).toEqual({ ...DEFAULT_VIEW, page: 'trial', ledgerAccountId: 'acc_12' });
    expect(parseSaved({ ...v01, view: { page: 'nope', ledgerAccountId: 'acc_99' } })?.view).toEqual(DEFAULT_VIEW);
  });

  it('keeps the journal history order, defaulting to newest first', () => {
    expect(parseSaved({ ...v01, view: { ...DEFAULT_VIEW, historyNewestFirst: false } })?.view.historyNewestFirst).toBe(false);
    expect(parseSaved({ ...v01, view: { page: 'trial', ledgerAccountId: null, historyNewestFirst: 'x' } })?.view.historyNewestFirst).toBe(true);
    expect(parseSaved({ ...v01, view: { ...DEFAULT_VIEW, ledgerStyle: 'balance' } })?.view.ledgerStyle).toBe('balance');
    expect(parseSaved({ ...v01, view: { page: 'trial', ledgerAccountId: null } })?.view.ledgerStyle).toBe('standard');
  });

  it('exports a book and imports it back', () => {
    const b = sample();
    expect(roundTrip(b)).toEqual(b);
    expect(importFile('not json')).toBeNull();
    expect(importFile('{"foo":1}')).toBeNull();
  });

  it('drops malformed items one by one', () => {
    const saved = parseSaved({
      ...v01,
      accounts: [...v01.accounts, { id: 'bad', name: '', category: 'asset', order: 1 }, { id: 'x', category: 'nope' }],
      journals: [
        ...v01.journals,
        { id: 'j1', debitAccountId: 'missing', creditAccountId: 'acc_1', amount: 5 },
        { id: 'j2', debitAccountId: 'acc_1', creditAccountId: 'acc_12', amount: -3 },
        { id: 'j3', debitAccountId: 'acc_1', creditAccountId: 'acc_1', amount: 3 },
        { id: 'j4', debitAccountId: 'acc_1', creditAccountId: 'acc_12', amount: 3 },
        { id: 'j5', debits: [{ accountId: 'acc_1', amount: 3 }], credits: [{ accountId: 'acc_12', amount: 2 }] },
        { id: 'j6', debits: [{ accountId: 'acc_1', amount: 3 }], credits: [] },
        { id: 'j7', debits: [{ accountId: 'acc_1', amount: 3 }], credits: [{ accountId: 'acc_12', amount: 1 }, { accountId: 'acc_12', amount: 2 }] },
        { id: 'j8', debits: [{ accountId: 'acc_1', amount: 3 }], credits: [{ accountId: 'acc_12', amount: 1 }, { accountId: 'acc_26', amount: 2 }] },
      ],
    });
    expect(saved?.book.accounts).toHaveLength(4);
    expect(saved?.book.journals.map((j) => j.id)).toEqual(['jrn_27', 'j4', 'j8']);
    expect(saved?.book.journals[1]?.description).toBe('');
  });

  it('puts 繰越利益剰余金 back under its fixed id and name', () => {
    const renamed = parseSaved({ ...v01, accounts: [...v01.accounts, { id: 'acc_13', name: '利益', category: 'equity', order: 5 }] });
    expect(renamed?.book.accounts.find((a) => a.id === RETAINED_EARNINGS_ID)).toMatchObject({ name: '繰越利益剰余金', order: 5 });
    expect(renamed?.book.accounts).toHaveLength(4);
    const misplaced = parseSaved({ ...v01, accounts: [...v01.accounts, { id: 'acc_13', name: '利益', category: 'asset', order: 3 }] });
    expect(misplaced?.book.accounts.filter((a) => a.id === RETAINED_EARNINGS_ID)).toEqual([
      { id: 'acc_13', name: '繰越利益剰余金', category: 'equity', order: 2 },
    ]);
  });

  it('keeps a valid opening balance and drops an invalid one as a whole', () => {
    const opening = [
      { accountId: 'acc_1', amount: 1200 },
      { accountId: 'acc_26', amount: -200 },
      { accountId: 'acc_12', amount: 1000 },
    ];
    expect(parseSaved({ ...v01, opening })?.book.opening).toEqual(opening);
    expect(parseSaved({ ...v01, opening: [...opening.slice(0, 2), { accountId: 'acc_12', amount: 999 }] })?.book.opening).toEqual([]);
    expect(parseSaved({ ...v01, opening: [{ accountId: 'acc_1', amount: 5 }, { accountId: 'missing', amount: 5 }] })?.book.opening).toEqual([]);
    expect(parseSaved({ ...v01, opening: 'x' })?.book.opening).toEqual([]);
    const b = { ...sample(), opening: [{ accountId: 'acc_1' as AccountId, amount: 500 }, { accountId: RETAINED_EARNINGS_ID, amount: 500 }] };
    expect(roundTrip(b)).toEqual(b);
  });

  it('keeps save slots one by one and exports them with the working book', () => {
    const b = sample();
    const slot = { mode: 'normal' as Mode, savedAt: '2026-12-01T03:34:00.000Z', book: { ...b, title: '第1問' } };
    // Before the data name (v1.1) the memo sat beside a book without a title; it becomes the title.
    const { title: _title, ...untitled } = b;
    const v10 = { mode: 'normal', memo: '第1問', savedAt: slot.savedAt, book: untitled };
    // A slot saved before the closing mode has no mode: it is a normal-mode book.
    const { mode: _, ...v09 } = v10;
    const slots = parseSlots([slot, v10, v09, { memo: 'broken', savedAt: 'x', book: b }, { memo: 'no book', savedAt: slot.savedAt }]);
    expect(slots).toEqual([slot, slot, slot, null, null]);
    expect(parseSlots('x')).toEqual(EMPTY_SLOTS);

    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(loadSlots(storage)).toEqual(EMPTY_SLOTS);
    saveSlots(storage, slots);
    expect(store.has(SLOTS_KEY)).toBe(true);
    expect(loadSlots(storage)).toEqual(slots);

    const books = { normal: presetBook(), closing: SAMPLES.find((x) => x.mode === 'closing')!.book() };
    const file = importFile(exportFile({ mode: 'closing', books }, slots));
    expect(file).toEqual({ books, mode: 'closing', slots });
    // A version 2 file has one (normal-mode) book and slots; version 1 has no slots either.
    const v2 = { app: 'ponacct', version: 2, accounts: b.accounts, journals: b.journals, opening: [], slots: [v10] };
    expect(importFile(JSON.stringify(v2))).toEqual({ books: { normal: { ...b, opening: [] } }, mode: null, slots: [slot, null, null, null, null] });
    expect(importFile(JSON.stringify({ app: 'ponacct', accounts: b.accounts, journals: b.journals }))?.slots).toBeNull();
  });

  it('keeps the data name with the book: trimmed, saved, exported, and untitled when missing', () => {
    const b = bookReducer(presetBook('closing'), { type: 'book/title', title: '  過去問 第3問  ' });
    expect(presetBook().title).toBe('');
    expect(b.title).toBe('過去問 第3問');
    expect(parseSaved(JSON.parse(serialize({ book: b, view: defaultView('closing') })), 'closing')?.book.title).toBe('過去問 第3問');
    expect(importFile(exportFile({ mode: 'closing', books: { normal: presetBook(), closing: b } }, EMPTY_SLOTS))?.books.closing?.title).toBe('過去問 第3問');
    // Older data has no name; a name that is not a string is dropped; a long one is kept whole.
    const { title: _t, ...untitled } = b;
    expect(parseSaved(untitled, 'closing')?.book.title).toBe('');
    expect(parseSaved({ ...untitled, title: 3 }, 'closing')?.book.title).toBe('');
    const long = 'あ'.repeat(30);
    expect(parseSaved({ ...untitled, title: long }, 'closing')?.book.title).toBe(long);
    // Samples load under their label.
    expect(SAMPLES.map((x) => x.book().title)).toEqual(SAMPLES.map((x) => x.label));
  });

  it('returns null for unreadable data', () => {
    expect(loadSaved({ getItem: () => '{broken' })).toBeNull();
    expect(loadSaved({ getItem: () => null })).toBeNull();
    expect(parseSaved({ accounts: 'x' })).toBeNull();
  });
});

describe('reports', () => {
  // 現金/資本金 10,000, 現金/買掛金 5,000, 旅費交通費/現金 1,000, plus 売掛金/売上 3,000.
  const book = (): Book => {
    const b = sample();
    return apply(b, { type: 'journal/add', entry: entry(b, '売掛金', '売上', 3000) });
  };

  it('posts journals to the general ledger with a running balance', () => {
    const b = book();
    const l = generalLedger(b, idOf(b, '現金'))!;
    expect(l.rows.map((r) => [r.no, r.side, counterName(r.counter), r.amount, r.balance])).toEqual([
      [1, 'debit', '資本金', 10000, 10000],
      [2, 'debit', '買掛金', 5000, 15000],
      [3, 'credit', '旅費交通費', 1000, 14000],
    ]);
    expect([l.debitTotal, l.creditTotal, l.balance]).toEqual([15000, 1000, 14000]);
    expect(generalLedger(b, idOf(b, '資本金'))!.balance).toBe(-10000);
  });

  it('posts a compound entry line by line, with 諸口 as the counter of the single side', () => {
    const b0 = presetBook();
    const b = apply(
      b0,
      { type: 'journal/add', entry: entry(b0, '現金', '資本金', 10000) },
      { type: 'journal/add', entry: compound(b0, [['仕入', 3000], ['旅費交通費', 500]], [['現金', 1500], ['買掛金', 2000]]) },
      { type: 'journal/add', entry: compound(b0, [['売掛金', 7000], ['現金', 1000]], [['売上', 8000]]) },
    );
    const cash = generalLedger(b, idOf(b, '現金'))!;
    expect(cash.rows.map((r) => [r.no, r.side, counterName(r.counter), r.amount])).toEqual([
      [1, 'debit', '資本金', 10000],
      [2, 'credit', '諸口', 1500],
      [3, 'debit', '売上', 1000],
    ]);
    expect(generalLedger(b, idOf(b, '売上'))!.rows.map((r) => counterName(r.counter))).toEqual(['諸口']);
    const t = trialBalance(b);
    expect([t.debitTotal, t.creditTotal]).toEqual([21500, 21500]);
    expect(sideTotal(summarize(b), 'debit')).toBe(sideTotal(summarize(b), 'credit'));
    expect(usedAccounts(b).map((a) => a.name)).toEqual(['現金', '売掛金', '買掛金', '資本金', '売上', '仕入', '旅費交通費']);
    expect(bookReducer(b, { type: 'account/delete', id: idOf(b, '旅費交通費') })).toBe(b);
  });

  it('lists only used accounts in display order', () => {
    expect(usedAccounts(book()).map((a) => a.name)).toEqual(['現金', '売掛金', '買掛金', '資本金', '売上', '旅費交通費']);
  });

  it('builds a trial balance whose debit and credit columns agree', () => {
    const t = trialBalance(book());
    expect(t.debitTotal).toBe(t.creditTotal);
    expect(t.debitBalance).toBe(t.creditBalance);
    expect(t.debitTotal).toBe(19000);
    expect(t.debitBalance).toBe(18000);
    expect(t.rows.find((r) => r.account.name === '現金')).toMatchObject({ debitTotal: 15000, creditTotal: 1000, debitBalance: 14000, creditBalance: 0, balanceSide: 'debit' });
  });

  it('carries net income from the income statement into the balance sheet', () => {
    const b = book();
    const pl = incomeStatement(b);
    expect([pl.revenue.total, pl.expense.total, pl.netIncome, pl.total]).toEqual([3000, 1000, 2000, 3000]);
    const bs = balanceSheet(b);
    expect(bs.netIncome).toBe(2000);
    expect([bs.debitTotal, bs.creditTotal]).toEqual([17000, 17000]);
  });

  it('handles a net loss', () => {
    const pl = incomeStatement(sample());
    expect([pl.netIncome, pl.total]).toEqual([-1000, 1000]);
    const bs = balanceSheet(sample());
    expect(bs.debitTotal).toBe(bs.creditTotal);
  });

  it('ships sample books that survive validation and balance', () => {
    for (const s of SAMPLES) {
      const b = s.book();
      const books = { normal: presetBook(), closing: presetBook('closing'), [s.mode]: b };
      expect(importFile(exportFile({ mode: s.mode, books }, EMPTY_SLOTS))?.books[s.mode]).toEqual(b);
      const bs = balanceSheet(b);
      expect(bs.debitTotal).toBe(bs.creditTotal);
    }
  });

  it('keeps the shop sample plausible: a small profit and no balance on its wrong side but the contra asset', () => {
    const b = SAMPLES[0]!.book();
    expect(b.opening.length).toBeGreaterThan(0);
    expect(incomeStatement(b).netIncome).toBe(26325);
    const bal = balances(b);
    const wrongSide = b.accounts.filter((a) => (bal.get(a.id) ?? 0) < 0).map((a) => a.name);
    expect(wrongSide).toEqual(['減価償却累計額']);
  });
});

describe('closing mode', () => {
  const closingSample = () => SAMPLES.find((x) => x.key === 'closing')!.book();
  const row = (book: Book, name: string, debit: number | '', credit: number | ''): TrialDraftRow => ({
    accountId: idOf(book, name),
    debit: String(debit),
    credit: String(credit),
  });
  const blank: TrialDraftRow = { accountId: '', debit: '', credit: '' };

  it('starts from a chart of accounts for year-end adjustments, 繰越利益剰余金 still acc_13', () => {
    const b = presetBook('closing');
    const names = b.accounts.map((a) => a.name);
    for (const name of ['繰越商品', '貸倒引当金', '減価償却累計額', '貯蔵品', '未払法人税等', '減価償却費', '貸倒引当金繰入', '法人税等']) {
      expect(names).toContain(name);
    }
    expect(names).not.toContain('商品');
    expect(b.accounts.find((a) => a.id === RETAINED_EARNINGS_ID)?.name).toBe('繰越利益剰余金');
    expect(new Set(b.accounts.map((a) => a.id)).size).toBe(b.accounts.length);
    // Shared accounts keep the normal-mode ids; 繰越商品 takes over 商品's.
    expect(idOf(b, '現金')).toBe(idOf(presetBook(), '現金'));
    expect(idOf(b, '繰越商品')).toBe(idOf(presetBook(), '商品'));
  });

  it('parses the 前T/B form in row order, any category, contra accounts on the credit side', () => {
    const b = presetBook('closing');
    const r = parseTrial(b, [row(b, '現金', 1000, ''), blank, row(b, '貸倒引当金', '', 100), row(b, '仕入', 600, ''), row(b, '売上', '', 1500)]);
    expect(r).toEqual({
      ok: true,
      lines: [
        { accountId: idOf(b, '現金'), amount: 1000 },
        { accountId: idOf(b, '貸倒引当金'), amount: -100 },
        { accountId: idOf(b, '仕入'), amount: 600 },
        { accountId: idOf(b, '売上'), amount: 1500 },
      ],
    });
    expect(parseTrial(b, [blank])).toEqual({ ok: true, lines: [] });
    expect(parseTrial(b, [row(b, '現金', 100, 100)])).toEqual({ ok: false, error: TRIAL_ERROR.bothSides });
    expect(parseTrial(b, [{ accountId: '', debit: '100', credit: '' }])).toEqual({ ok: false, error: TRIAL_ERROR.account });
    expect(parseTrial(b, [row(b, '現金', '', '')])).toEqual({ ok: false, error: TRIAL_ERROR.amount });
    expect(parseTrial(b, [row(b, '現金', 1.5, '')])).toEqual({ ok: false, error: TRIAL_ERROR.amount });
    expect(parseTrial(b, [row(b, '現金', 100, ''), row(b, '現金', '', 100)])).toEqual({ ok: false, error: TRIAL_ERROR.duplicate });
    expect(parseTrial(b, [row(b, '現金', 100, ''), row(b, '売上', '', 90)])).toEqual({ ok: false, error: TRIAL_ERROR.unbalanced });
  });

  it('keeps a P/L 前T/B only in closing mode', () => {
    const b = closingSample();
    const raw = JSON.parse(serialize({ book: b, view: defaultView('closing') }));
    expect(parseSaved(raw, 'closing')?.book).toEqual(b);
    // The same lines are not an opening balance: normal mode drops them.
    expect(parseSaved(raw, 'normal')?.book.opening).toEqual([]);
    // Pages of the other mode fall back to the mode's first page.
    expect(parseSaved({ ...raw, view: { ...DEFAULT_VIEW, page: 'trial' } }, 'closing')?.view.page).toBe('pretrial');
    expect(parseSaved({ ...raw, view: { ...DEFAULT_VIEW, page: 'worksheet' } }, 'normal')?.view.page).toBe('balance');
  });

  it('stores each mode under its own key and remembers the mode', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const b = closingSample();
    save(storage, { book: b, view: defaultView('closing') }, 'closing');
    expect(store.has(STORAGE_KEYS.closing)).toBe(true);
    expect(store.has(STORAGE_KEYS.normal)).toBe(false);
    expect(loadSaved(storage, 'closing')?.book).toEqual(b);
    expect(loadMode(storage)).toBe('normal');
    saveMode(storage, 'closing');
    expect(loadMode(storage)).toBe('closing');
  });

  it('builds the 前T/B, 後T/B and 精算表 of the sample problem', () => {
    const b = closingSample();
    const pre = preTrial(b);
    expect(pre.rows).toHaveLength(24);
    expect(pre.total).toEqual({ debit: 11_409_000, credit: 11_409_000 });
    expect(pre.rows[4]).toMatchObject({ account: { name: '貸倒引当金' }, debit: 0, credit: 9_000 });

    const post = postTrial(b);
    const by = (name: string) => post.rows.find((r) => r.account.name === name)!;
    expect(post.total.debit).toBe(post.total.credit);
    expect(by('仕入')).toMatchObject({ debit: 4_140_000, before: { debit: 4_200_000 }, changed: true, added: false });
    expect(by('繰越商品')).toMatchObject({ debit: 380_000, changed: true });
    expect(by('現金')).toMatchObject({ debit: 181_000, changed: false });
    expect(by('現金過不足')).toMatchObject({ debit: 0, credit: 0, before: { debit: 5_000 }, changed: true });
    expect(cashOverShortLeft(b)).toBe(0);
    expect(by('減価償却累計額')).toMatchObject({ credit: 600_000, changed: true });
    // Cleared by the tax entry: still listed, now zero.
    expect(by('仮払法人税等')).toMatchObject({ debit: 0, credit: 0, changed: true });
    expect(by('法人税等')).toMatchObject({ debit: 109_800, added: true });
    // By the five elements; within each, the 前T/B order and then the added accounts in chart order.
    expect(post.rows.map((r) => r.account.name)).toEqual([
      '現金', '現金過不足', '当座預金', '売掛金', '貸倒引当金', '繰越商品', '仮払法人税等', '備品', '減価償却累計額', '貯蔵品', '前払費用',
      '買掛金', '借入金', '未払費用', '前受収益', '未払法人税等',
      '資本金', '繰越利益剰余金',
      '売上', '受取手数料',
      '仕入', '給料', '支払家賃', '保険料', '通信費', '水道光熱費', '消耗品費', '租税公課', '支払利息', '減価償却費', '貸倒引当金繰入', '雑損', '法人税等',
    ]);
    // The worksheet keeps the 前T/B rows first and appends the added accounts.
    expect(worksheet(b).rows.slice(24).map((r) => r.account.name)).toEqual([
      '貯蔵品', '前払費用', '未払費用', '前受収益', '未払法人税等', '減価償却費', '貸倒引当金繰入', '雑損', '法人税等',
    ]);

    const ws = worksheet(b);
    expect(ws.netIncome).toBe(256_200);
    expect(ws.netIncome).toBe(incomeStatement(b).netIncome);
    expect(ws.total.trial).toEqual(pre.total);
    expect(ws.total.adjust.debit).toBe(ws.total.adjust.credit);
    expect(ws.total.pl.debit).toBe(ws.total.pl.credit);
    expect(ws.total.bs.debit).toBe(ws.total.bs.credit);
    const 仕入 = ws.rows.find((r) => r.account.name === '仕入')!;
    expect(仕入).toMatchObject({ trial: { debit: 4_200_000 }, adjust: { debit: 320_000, credit: 380_000 }, pl: { debit: 4_140_000 }, bs: { debit: 0, credit: 0 } });
    // The worksheet's B/S keeps 繰越利益剰余金 at its ledger balance; net income is its own line.
    expect(ws.rows.find((r) => r.account.id === RETAINED_EARNINGS_ID)!.bs).toEqual({ debit: 0, credit: 396_000 });
    expect(balanceSheet(b).debitTotal).toBe(balanceSheet(b).creditTotal);
  });

  it('labels a loss on the opposite sides of the worksheet', () => {
    const b0 = presetBook('closing');
    const t = parseTrial(b0, [row(b0, '現金', 1000, ''), row(b0, '資本金', '', 1000)]);
    const b = apply({ ...b0, opening: t.ok ? t.lines : [] }, { type: 'journal/add', entry: entry(b0, '保険料', '現金', 300) });
    const ws = worksheet(b);
    expect(ws.netIncome).toBe(-300);
    expect(ws.total.pl).toEqual({ debit: 300, credit: 300 });
    expect(ws.total.bs).toEqual({ debit: 1000, credit: 1000 });
  });
});

describe('現金過不足 (closing mode)', () => {
  const apply = (book: Book, ...actions: BookAction[]) => actions.reduce(bookReducer, book);
  const trial = (book: Book, rows: [string, number | '', number | ''][]) => {
    const r = parseTrial(book, rows.map(([name, debit, credit]) => ({ accountId: idOf(book, name), debit: String(debit), credit: String(credit) })));
    if (!r.ok) throw new Error(r.error);
    return { ...book, opening: r.lines };
  };

  it('sits right after 現金 in the closing preset only, under its fixed id, and cannot be renamed, deleted or moved', () => {
    const b = presetBook('closing');
    expect(accountsIn(b.accounts, 'asset').map((a) => a.name).slice(0, 3)).toEqual(['現金', '現金過不足', '当座預金']);
    expect(idOf(b, '現金過不足')).toBe(CASH_OVER_SHORT_ID);
    expect(presetBook().accounts.some((a) => a.id === CASH_OVER_SHORT_ID)).toBe(false);
    expect(
      apply(
        b,
        { type: 'account/rename', id: CASH_OVER_SHORT_ID, name: '雑' },
        { type: 'account/delete', id: CASH_OVER_SHORT_ID },
        { type: 'account/move', id: CASH_OVER_SHORT_ID, delta: 1 },
      ),
    ).toEqual(b);
  });

  it('is added after 現金 to closing books saved without it, and nowhere else', () => {
    const old = { ...presetBook('closing'), accounts: presetBook('closing').accounts.filter((a) => a.id !== CASH_OVER_SHORT_ID) };
    const closing = parseSaved(JSON.parse(serialize({ book: old, view: defaultView('closing') })), 'closing')!.book;
    expect(accountsIn(closing.accounts, 'asset').map((a) => [a.name, a.order]).slice(0, 3)).toEqual([['現金', 1], ['現金過不足', 2], ['当座預金', 3]]);
    const normal = parseSaved(JSON.parse(serialize({ book: presetBook(), view: DEFAULT_VIEW })), 'normal')!.book;
    expect(normal.accounts.some((a) => a.id === CASH_OVER_SHORT_ID)).toBe(false);
  });

  it('keeps 現金 and 現金過不足 at the head of the assets in closing mode', () => {
    const b = presetBook('closing');
    const cash = idOf(b, '現金');
    const deposit = idOf(b, '当座預金');
    // Neither moves, 現金 cannot be deleted, and nothing passes them.
    expect(
      apply(
        b,
        { type: 'account/move', id: cash, delta: 1 },
        { type: 'account/move', id: deposit, delta: -1 },
        { type: 'account/delete', id: cash },
      ),
    ).toEqual(b);
    // 現金 stays free in normal mode.
    const normal = apply(presetBook(), { type: 'account/move', id: idOf(presetBook(), '現金'), delta: 1 });
    expect(accountsIn(normal.accounts, 'asset')[0]!.name).toBe('普通預金');
    // A closing book saved with 現金 moved down is put back in line on load.
    const moved = { ...b, accounts: b.accounts.map((a) => (a.id === cash ? { ...a, order: 99 } : a)) };
    const loaded = parseSaved(JSON.parse(serialize({ book: moved, view: defaultView('closing') })), 'closing')!.book;
    expect(accountsIn(loaded.accounts, 'asset').map((a) => a.name).slice(0, 3)).toEqual(['現金', '現金過不足', '当座預金']);
  });

  it('puts 現金過不足 right after 現金 in the 前T/B whatever row it was entered on', () => {
    const b0 = presetBook('closing');
    const b = trial(b0, [['現金', 1000, ''], ['資本金', '', 800], ['仕入', 300, ''], ['現金過不足', 100, ''], ['売上', '', 600]]);
    const names = ['現金', '現金過不足', '資本金', '仕入', '売上'];
    expect(preTrial(b).rows.map((r) => r.account.name)).toEqual(names);
    expect(worksheet(b).rows.map((r) => r.account.name)).toEqual(names);
    // The 後T/B goes by the five elements, 現金過不足 still right after 現金.
    expect(postTrial(b).rows.map((r) => r.account.name)).toEqual(['現金', '現金過不足', '資本金', '売上', '仕入']);
    // Stored data entered in another order reads back the same way.
    const shuffled = { ...b, opening: [...b.opening].reverse() };
    const loaded = parseSaved(JSON.parse(serialize({ book: shuffled, view: defaultView('closing') })), 'closing')!.book;
    expect(loaded.opening.map((o) => o.accountId).indexOf(CASH_OVER_SHORT_ID)).toBe(loaded.opening.map((o) => o.accountId).indexOf(idOf(b, '現金')) + 1);
  });

  it('takes either side in the 前T/B and is left over until an adjusting entry clears it', () => {
    const b0 = presetBook('closing');
    const credit = trial(b0, [['現金', 1000, ''], ['現金過不足', '', 200], ['資本金', '', 800]]);
    expect(cashOverShortLeft(credit)).toBe(-200);
    // A credit balance heads the liabilities on the B/S; the B/S still balances.
    const bs = balanceSheet(credit);
    expect(bs.liability.items[0]).toMatchObject({ account: { id: CASH_OVER_SHORT_ID }, value: 200 });
    expect(bs.asset.items.some((i) => i.account.id === CASH_OVER_SHORT_ID)).toBe(false);
    expect([bs.debitTotal, bs.creditTotal]).toEqual([1000, 1000]);
    expect(worksheet(credit).rows.find((r) => r.account.id === CASH_OVER_SHORT_ID)!.bs).toEqual({ debit: 0, credit: 200 });

    const cleared = apply(credit, { type: 'journal/add', entry: entry(b0, '現金過不足', '雑収入', 200) });
    expect(cashOverShortLeft(cleared)).toBe(0);
    expect(balanceSheet(cleared).liability.items).toHaveLength(0);
    // The 後T/B keeps the cleared row, marked as changed.
    expect(postTrial(cleared).rows.find((r) => r.account.id === CASH_OVER_SHORT_ID)).toMatchObject({ debit: 0, credit: 0, changed: true });

    const debit = trial(b0, [['現金', 1000, ''], ['現金過不足', 300, ''], ['資本金', '', 1300]]);
    expect(cashOverShortLeft(debit)).toBe(300);
    expect(balanceSheet(debit).asset.items.map((i) => i.account.name)).toEqual(['現金', '現金過不足']);
  });
});
