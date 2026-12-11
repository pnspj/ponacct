// Ready-made books: the sample in the data dialog, and the guide's examples (built with the same helper).

import { bookReducer, parseOpening, presetBook } from './book';
import type { CategoryKey } from './categories';
import { newAccountId, newJournalId, type Book } from './types';

export interface Sample {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly book: () => Book;
}

/** [account, amount] by account name. */
export type Side = readonly (readonly [string, number])[];

/** A single entry as [debit account, credit account, amount, description], or a compound one. */
export type Line =
  | readonly [string, string, number, string]
  | { readonly debits: Side; readonly credits: Side; readonly description: string };

/** A book by account names: the preset plus `accounts`, an optional opening balance and journal lines. */
export interface BookSpec {
  /** Accounts added to the preset, at the end of their category. */
  readonly accounts?: readonly (readonly [CategoryKey, string])[];
  /** Opening balances, home-side positive: the debit side holds assets, the credit side liabilities and equity. */
  readonly opening?: { readonly debits: Side; readonly credits: Side };
  readonly lines: readonly Line[];
}

/** Build a book from a spec; throws on unknown names or an unbalanced opening (caught by the tests). */
export const buildBook = (spec: BookSpec): Book => {
  const withAccounts = (spec.accounts ?? []).reduce(
    (b, [category, name]) => bookReducer(b, { type: 'account/add', id: newAccountId(), name, category }),
    presetBook(),
  );
  const id = (name: string) => {
    const a = withAccounts.accounts.find((x) => x.name === name);
    if (!a) throw new Error(`Unknown sample account: ${name}`);
    return a.id;
  };
  const side = (s: Side) => s.map(([name, amount]) => ({ accountId: id(name), amount }));
  const draft = (s: Side) => s.map(([name, amount]) => ({ accountId: id(name), amount: String(amount) }));
  // Through the form's own rules, so a sample can never hold an unbalanced opening.
  const opening = parseOpening(withAccounts, { debits: draft(spec.opening?.debits ?? []), credits: draft(spec.opening?.credits ?? []) });
  if (!opening.ok) throw new Error(`Invalid sample opening: ${opening.error}`);
  return {
    accounts: withAccounts.accounts,
    opening: opening.lines,
    journals: spec.lines.map((line) => {
      const { debits, credits, description } = Array.isArray(line)
        ? { debits: [[line[0], line[2]]] as Side, credits: [[line[1], line[2]]] as Side, description: line[3] }
        : (line as Exclude<Line, readonly unknown[]>);
      return { id: newJournalId(), debits: side(debits), credits: side(credits), description };
    }),
  };
};

/**
 * A variety shop in its second year: carried-over balances (with a contra asset), a capital increase,
 * returns on both sides (which show as inverted P/L badges), prepaid rent, an advance from a customer,
 * withheld tax collected and paid, and every kind of entry from single to three-line compound.
 */
const SHOP: BookSpec = {
  accounts: [['asset', '減価償却累計額']],
  opening: {
    debits: [
      ['現金', 150_000],
      ['普通預金', 1_400_000],
      ['売掛金', 300_000],
      ['備品', 600_000],
      ['減価償却累計額', -120_000],
    ],
    credits: [
      ['買掛金', 250_000],
      ['借入金', 800_000],
      ['預り金', 15_000],
      ['資本金', 1_000_000],
      ['繰越利益剰余金', 265_000],
    ],
  },
  lines: [
    ['普通預金', '資本金', 500_000, '増資の払込を受ける'],
    ['現金', '普通預金', 100_000, '預金から引き出し'],
    ['預り金', '現金', 15_000, '前月分の源泉所得税を納付'],
    ['普通預金', '売掛金', 300_000, '前月の売掛金の入金'],
    ['買掛金', '普通預金', 250_000, '前月の買掛金の支払い'],
    ['仕入', '買掛金', 400_000, '商品を掛けで仕入れ'],
    ['買掛金', '仕入', 20_000, '仕入れた商品の一部を返品'],
    { debits: [['売掛金', 450_000], ['現金', 150_000]], credits: [['売上', 600_000]], description: '商品を販売、一部は現金で受け取り' },
    ['売上', '売掛金', 15_000, '販売した商品の返品を受ける'],
    ['現金', '前受金', 30_000, '注文の手付金を受け取り'],
    { debits: [['前受金', 30_000], ['売掛金', 70_000]], credits: [['売上', 100_000]], description: '注文の商品を引き渡し、手付金を充当' },
    { debits: [['備品', 150_000]], credits: [['普通預金', 50_000], ['未払金', 100_000]], description: 'ショーケースを購入、残りは翌月払い' },
    { debits: [['支払家賃', 80_000], ['前払費用', 80_000]], credits: [['普通預金', 160_000]], description: '今月分と来月分の家賃を支払い' },
    { debits: [['給料', 180_000]], credits: [['預り金', 12_000], ['普通預金', 168_000]], description: '源泉所得税を差し引いて給料を支払い' },
    { debits: [['水道光熱費', 18_000], ['通信費', 9_000]], credits: [['普通預金', 27_000]], description: '光熱費・通信費の引き落とし' },
    ['消耗品費', '現金', 6_000, '包装資材'],
    ['旅費交通費', '現金', 3_200, '仕入先への交通費'],
    ['普通預金', '受取手数料', 20_000, '委託販売の手数料'],
    ['現金', '雑収入', 1_500, '空き箱の売却代'],
    { debits: [['借入金', 100_000], ['支払利息', 4_000]], credits: [['普通預金', 104_000]], description: '借入金の一部を利息とともに返済' },
    ['普通預金', '受取利息', 25, '預金利息'],
  ],
};

export const SAMPLES: readonly Sample[] = [
  {
    key: 'shop',
    label: '雑貨店の1か月（2期目）',
    description: '開始残高から始まり、増資・返品・前払家賃・源泉所得税の預り・複合仕訳などを含む21件の仕訳',
    book: () => buildBook(SHOP),
  },
];
