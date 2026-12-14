// The books, in the order they are made: journal → general ledger → trial
// balance → income statement → balance sheet. Each is a fold over postings.

import { CATEGORIES, CATEGORY, CATEGORY_KEYS, OPPOSITE, type CategoryKey, type Side } from './categories';
import { accountMap, accountsIn, balances, debitPositive, postings, postingsOf, summarize, type CategorySummary } from './ledger';
import { CASH_OVER_SHORT_ID, RETAINED_EARNINGS_ID, type Account, type AccountId, type Book, type JournalId } from './types';

/** Journal numbers are 1-based positions in entry order; they stand in for dates. */
export const journalNumbers = (book: Book): ReadonlyMap<JournalId, number> =>
  new Map(book.journals.map((j, i) => [j.id, i + 1]));

/** Debit-positive balance → the side it sits on, or null when it is zero. */
const sideOf = (debitMinusCredit: number): Side | null =>
  debitMinusCredit > 0 ? 'debit' : debitMinusCredit < 0 ? 'credit' : null;

// ---------- General ledger ----------

export interface LedgerRow {
  /** Journal number; null for the opening row. */
  readonly no: number | null;
  readonly journalId: JournalId | null;
  /** Which side of this account the amount was posted to. */
  readonly side: Side;
  /**
   * The account on the opposite side of the entry, 'various' (諸口) when there are several,
   * or 'opening' (前期繰越) for the balance carried over.
   */
  readonly counter: Account | 'various' | 'opening';
  readonly description: string;
  readonly amount: number;
  /** Running balance, debit-positive. */
  readonly balance: number;
}

export interface Ledger {
  readonly account: Account;
  readonly rows: readonly LedgerRow[];
  readonly debitTotal: number;
  readonly creditTotal: number;
  /** Closing balance, debit-positive. */
  readonly balance: number;
}

export function generalLedger(book: Book, accountId: AccountId): Ledger | null {
  const byId = accountMap(book);
  const account = byId.get(accountId);
  if (!account) return null;
  const rows: LedgerRow[] = [];
  let balance = 0;
  let debitTotal = 0;
  let creditTotal = 0;
  const opening = book.opening.find((o) => o.accountId === accountId);
  if (opening) {
    // Home-side positive; a negative opening (contra account, deficit) sits on the other side.
    const home = CATEGORY[account.category].home;
    const side = opening.amount > 0 ? home : OPPOSITE[home];
    const amount = Math.abs(opening.amount);
    if (side === 'debit') debitTotal += amount;
    else creditTotal += amount;
    balance = debitTotal - creditTotal;
    rows.push({ no: null, journalId: null, side, counter: 'opening', description: '', amount, balance });
  }
  book.journals.forEach((j, i) => {
    for (const p of postingsOf(j)) {
      if (p.accountId !== accountId) continue;
      const others = p.side === 'debit' ? j.credits : j.debits;
      const counter = others.length === 1 ? byId.get(others[0]!.accountId) : 'various';
      if (!counter) continue;
      if (p.side === 'debit') debitTotal += p.amount;
      else creditTotal += p.amount;
      balance = debitTotal - creditTotal;
      rows.push({ no: i + 1, journalId: j.id, side: p.side, counter, description: j.description, amount: p.amount, balance });
    }
  });
  return { account, rows, debitTotal, creditTotal, balance };
}

/** Accounts that appear in at least one journal or opening balance, in display order. */
export function usedAccounts(book: Book): Account[] {
  const used = new Set<string>([...book.opening.map((o) => o.accountId), ...book.journals.flatMap(postingsOf).map((p) => p.accountId)]);
  return CATEGORIES.flatMap((c) => accountsIn(book.accounts, c.key)).filter((a) => used.has(a.id));
}

// ---------- Trial balance (合計残高試算表) ----------

export interface TrialRow {
  readonly account: Account;
  readonly debitTotal: number;
  readonly creditTotal: number;
  readonly debitBalance: number;
  readonly creditBalance: number;
  readonly balanceSide: Side | null;
}

export interface TrialBalance {
  readonly rows: readonly TrialRow[];
  readonly debitTotal: number;
  readonly creditTotal: number;
  readonly debitBalance: number;
  readonly creditBalance: number;
}

export function trialBalance(book: Book): TrialBalance {
  const rows = usedAccounts(book).map((account): TrialRow => {
    const l = generalLedger(book, account.id)!;
    return {
      account,
      debitTotal: l.debitTotal,
      creditTotal: l.creditTotal,
      debitBalance: Math.max(l.balance, 0),
      creditBalance: Math.max(-l.balance, 0),
      balanceSide: sideOf(l.balance),
    };
  });
  const sum = (f: (r: TrialRow) => number) => rows.reduce((s, r) => s + f(r), 0);
  return {
    rows,
    debitTotal: sum((r) => r.debitTotal),
    creditTotal: sum((r) => r.creditTotal),
    debitBalance: sum((r) => r.debitBalance),
    creditBalance: sum((r) => r.creditBalance),
  };
}

// ---------- Financial statements (勘定式) ----------

/** A statement section: one category's accounts with non-zero balances (home-positive). */
export interface Section extends CategorySummary {
  readonly category: CategoryKey;
}

export interface IncomeStatement {
  readonly expense: Section;
  readonly revenue: Section;
  /** Revenue minus expense; negative is a net loss. */
  readonly netIncome: number;
  /** Both sides after placing net income (or loss) on the balancing side. */
  readonly total: number;
}

export interface BalanceSheet {
  readonly asset: Section;
  readonly liability: Section;
  /** Equity with net income merged into 繰越利益剰余金 (RETAINED_EARNINGS_ID). */
  readonly equity: Section;
  /** 繰越利益剰余金 as the ledger has it (opening balance plus entries), before net income. */
  readonly retainedLedger: number;
  /** Carried over from the income statement into 繰越利益剰余金. */
  readonly netIncome: number;
  readonly debitTotal: number;
  readonly creditTotal: number;
}

const sectionsOf = (book: Book) => {
  const s = summarize(book);
  const of = (category: CategoryKey): Section => ({ category, ...s[category] });
  return { asset: of('asset'), liability: of('liability'), equity: of('equity'), revenue: of('revenue'), expense: of('expense') };
};

export function incomeStatement(book: Book): IncomeStatement {
  const { revenue, expense } = sectionsOf(book);
  const netIncome = revenue.total - expense.total;
  return { revenue, expense, netIncome, total: Math.max(revenue.total, expense.total) };
}

export function balanceSheet(book: Book): BalanceSheet {
  const { asset, liability, equity: ledgerEquity, revenue, expense } = sectionsOf(book);
  const netIncome = revenue.total - expense.total;
  const retained = book.accounts.find((a) => a.id === RETAINED_EARNINGS_ID);
  const retainedLedger = ledgerEquity.items.find((i) => i.account.id === RETAINED_EARNINGS_ID)?.value ?? 0;
  const items = retained
    ? accountsIn(book.accounts, 'equity')
        .map((account) => ({ account, value: ledgerEquity.items.find((i) => i.account.id === account.id)?.value ?? 0 }))
        .map((i) => (i.account.id === RETAINED_EARNINGS_ID ? { ...i, value: i.value + netIncome } : i))
        .filter((i) => i.value !== 0)
    : ledgerEquity.items;
  const equity: Section = { category: 'equity', items, total: ledgerEquity.total + netIncome };
  // 現金過不足 sits on the side of its balance: a credit balance leaves the assets and heads the liabilities.
  const cos = asset.items.find((i) => i.account.id === CASH_OVER_SHORT_ID);
  const [assets, liabilities] =
    cos && cos.value < 0
      ? [
          { ...asset, items: asset.items.filter((i) => i !== cos), total: asset.total - cos.value },
          { ...liability, items: [{ account: cos.account, value: -cos.value }, ...liability.items], total: liability.total - cos.value },
        ]
      : [asset, liability];
  return {
    asset: assets,
    liability: liabilities,
    equity,
    retainedLedger,
    netIncome,
    debitTotal: assets.total,
    creditTotal: liabilities.total + equity.total,
  };
}

/** 現金過不足 still left after the adjusting entries, debit-positive; 0 when cleared (or absent). */
export const cashOverShortLeft = (book: Book): number => balances(book).get(CASH_OVER_SHORT_ID) ?? 0;

/** Where net income goes on the income statement: the debit side for a profit, credit for a loss. */
export const netIncomeSide = (netIncome: number): Side => (netIncome >= 0 ? 'debit' : 'credit');

// ---------- Closing mode: 前T/B, 後T/B, 精算表 ----------

/** An amount split onto its side; at most one of the two is non-zero for a balance. */
export interface AmountPair {
  readonly debit: number;
  readonly credit: number;
}

const pairOf = (debitMinusCredit: number): AmountPair => ({
  debit: Math.max(debitMinusCredit, 0),
  credit: Math.max(-debitMinusCredit, 0),
});

const sumPairs = (pairs: readonly AmountPair[]): AmountPair => ({
  debit: pairs.reduce((s, p) => s + p.debit, 0),
  credit: pairs.reduce((s, p) => s + p.credit, 0),
});

/** Debit-positive 前T/B amount per account. */
const preAmounts = (book: Book): Map<AccountId, number> => {
  const byId = accountMap(book);
  return new Map(
    book.opening.flatMap((o) => {
      const a = byId.get(o.accountId);
      return a ? [[o.accountId, debitPositive(a.category, o.amount)] as const] : [];
    }),
  );
};

/** Report order in closing mode: the 前T/B rows as entered, then accounts only the adjusting entries use. */
export function closingAccounts(book: Book): Account[] {
  const byId = accountMap(book);
  const pre = book.opening.flatMap((o) => byId.get(o.accountId) ?? []);
  const seen = new Set<string>(pre.map((a) => a.id));
  return [...pre, ...usedAccounts(book).filter((a) => !seen.has(a.id))];
}

export interface PairRow extends AmountPair {
  readonly account: Account;
}

export interface PreTrial {
  readonly rows: readonly PairRow[];
  readonly total: AmountPair;
}

/** 決算整理前残高試算表: the trial balance as entered, untouched by the adjusting entries. */
export function preTrial(book: Book): PreTrial {
  const pre = preAmounts(book);
  const byId = accountMap(book);
  const rows = book.opening.flatMap((o) => {
    const account = byId.get(o.accountId);
    return account ? [{ account, ...pairOf(pre.get(o.accountId)!) }] : [];
  });
  return { rows, total: sumPairs(rows) };
}

export interface PostTrialRow extends PairRow {
  readonly before: AmountPair;
  /** In the 前T/B with a different amount, or not in it at all. */
  readonly changed: boolean;
  /** First appears with the adjusting entries. */
  readonly added: boolean;
}

export interface PostTrial {
  readonly rows: readonly PostTrialRow[];
  readonly total: AmountPair;
}

/**
 * 決算整理後残高試算表: 前T/B plus the adjusting entries, with what changed marked.
 * Rows go by the five elements; within each, the 前T/B order, then the accounts the adjustments added.
 */
export function postTrial(book: Book): PostTrial {
  const pre = preAmounts(book);
  const bal = balances(book);
  const rank = (a: Account) => CATEGORY_KEYS.indexOf(a.category);
  // Array.prototype.sort is stable, so the order within a category is kept.
  const accounts = closingAccounts(book).sort((a, b) => rank(a) - rank(b));
  const rows = accounts.map((account): PostTrialRow => {
    const after = debitPositive(account.category, bal.get(account.id) ?? 0);
    const before = pre.get(account.id);
    return {
      account,
      ...pairOf(after),
      before: pairOf(before ?? 0),
      changed: before !== after,
      added: before === undefined,
    };
  });
  return { rows, total: sumPairs(rows) };
}

export interface WorksheetRow {
  readonly account: Account;
  /** 試算表欄: the 前T/B. */
  readonly trial: AmountPair;
  /** 修正記入欄: what the adjusting entries posted to each side (gross, not netted). */
  readonly adjust: AmountPair;
  /** 損益計算書欄 / 貸借対照表欄: the adjusted balance, in the column of its statement. */
  readonly pl: AmountPair;
  readonly bs: AmountPair;
  /** As in the 後T/B: the adjusted balance differs from the 前T/B, or the account is not in it. */
  readonly changed: boolean;
  readonly added: boolean;
}

export interface Worksheet {
  readonly rows: readonly WorksheetRow[];
  /** Revenue minus expense; negative is a net loss. */
  readonly netIncome: number;
  /** Column totals; pl and bs include the net income line, so each pair balances. */
  readonly total: { readonly trial: AmountPair; readonly adjust: AmountPair; readonly pl: AmountPair; readonly bs: AmountPair };
}

const ZERO: AmountPair = { debit: 0, credit: 0 };

/** 精算表: 試算表 → 修正記入 → 損益計算書 / 貸借対照表, with net income balancing the last two. */
export function worksheet(book: Book): Worksheet {
  const pre = preAmounts(book);
  const bal = balances(book);
  const adjust = new Map<string, { debit: number; credit: number }>();
  for (const p of postings(book)) {
    const a = adjust.get(p.accountId) ?? { debit: 0, credit: 0 };
    a[p.side] += p.amount;
    adjust.set(p.accountId, a);
  }
  const rows = closingAccounts(book).map((account): WorksheetRow => {
    const balance = debitPositive(account.category, bal.get(account.id) ?? 0);
    const before = pre.get(account.id);
    const after = pairOf(balance);
    const onPL = CATEGORY[account.category].statement === 'PL';
    return {
      account,
      trial: pairOf(before ?? 0),
      adjust: adjust.get(account.id) ?? ZERO,
      pl: onPL ? after : ZERO,
      bs: onPL ? ZERO : after,
      changed: before !== balance,
      added: before === undefined,
    };
  });
  const pl = sumPairs(rows.map((r) => r.pl));
  const bs = sumPairs(rows.map((r) => r.bs));
  const netIncome = pl.credit - pl.debit;
  // A profit sits on the P/L debit side and the B/S credit side; a loss the other way round.
  const line = pairOf(netIncome);
  return {
    rows,
    netIncome,
    total: {
      trial: sumPairs(rows.map((r) => r.trial)),
      adjust: sumPairs(rows.map((r) => r.adjust)),
      pl: { debit: pl.debit + line.debit, credit: pl.credit + line.credit },
      bs: { debit: bs.debit + line.credit, credit: bs.credit + line.debit },
    },
  };
}
