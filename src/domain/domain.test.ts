import { describe, expect, it } from 'vitest';
import { bookReducer, parseDraft, presetBook, type BookAction } from './book';
import { accountsIn, balances, sideTotal, summarize } from './ledger';
import { loadSaved, parseSaved, serialize } from './storage';
import type { AccountId, Book, JournalId } from './types';

const idOf = (book: Book, name: string): AccountId => {
  const a = book.accounts.find((x) => x.name === name);
  if (!a) throw new Error(`no account ${name}`);
  return a.id;
};

let n = 0;
const entry = (book: Book, debit: string, credit: string, amount: number, description = '') => ({
  id: `jrn_t${++n}` as JournalId,
  debitAccountId: idOf(book, debit),
  creditAccountId: idOf(book, credit),
  amount,
  description,
});

const apply = (book: Book, ...actions: BookAction[]) => actions.reduce(bookReducer, book);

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
    const updated = bookReducer(b, { type: 'journal/update', entry: { ...last, debitAccountId: idOf(b, '通信費'), amount: 2500 } });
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
  const draft = { debitAccountId: 'acc_1', creditAccountId: 'acc_12', amount: '100', description: ' memo ' };
  it('accepts a valid draft and trims the description', () => {
    expect(parseDraft(b, draft)).toEqual({
      ok: true,
      fields: { debitAccountId: 'acc_1', creditAccountId: 'acc_12', amount: 100, description: 'memo' },
    });
  });
  it.each([
    [{ debitAccountId: '' }, '借方・貸方の科目を選択してください'],
    [{ creditAccountId: 'acc_1' }, '借方と貸方に同じ科目は指定できません'],
    [{ amount: '0' }, '金額は1以上の整数で入力してください'],
    [{ amount: '1.5' }, '金額は1以上の整数で入力してください'],
    [{ amount: '' }, '金額は1以上の整数で入力してください'],
  ])('rejects %o', (patch, error) => {
    expect(parseDraft(b, { ...draft, ...patch })).toEqual({ ok: false, error });
  });
});

describe('storage', () => {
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

  it('reads data saved by v0.1 and writes the same layout back', () => {
    const saved = parseSaved(v01);
    expect(saved?.tab).toBe('accounts');
    expect(saved?.book.accounts.map((a) => a.name)).toEqual(['キャッシュ', '資本金', '建物']);
    expect(JSON.parse(serialize(saved!))).toEqual(v01);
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
      ],
    });
    expect(saved?.book.accounts).toHaveLength(3);
    expect(saved?.book.journals.map((j) => j.id)).toEqual(['jrn_27', 'j4']);
    expect(saved?.book.journals[1]?.description).toBe('');
  });

  it('returns null for unreadable data', () => {
    expect(loadSaved({ getItem: () => '{broken' })).toBeNull();
    expect(loadSaved({ getItem: () => null })).toBeNull();
    expect(parseSaved({ accounts: 'x' })).toBeNull();
  });
});
