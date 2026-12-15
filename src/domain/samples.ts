// Ready-made books: the samples in the data dialog, and the guide's examples (built with the same helper).

import { bookReducer, parseOpening, parseTrial, presetBook } from './book';
import type { CategoryKey } from './categories';
import { newAccountId, newJournalId, type Book, type Mode } from './types';

export interface Sample {
  readonly key: string;
  /** The mode the sample belongs to; loading it switches there. */
  readonly mode: Mode;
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

/** A book by account names: the mode's preset plus `accounts`, an optional opening balance (前T/B) and journal lines. */
export interface BookSpec {
  /** Default: normal. */
  readonly mode?: Mode;
  /** The data name the book loads with (a sample's label). Default: untitled. */
  readonly title?: string;
  /** Accounts added to the preset, at the end of their category. */
  readonly accounts?: readonly (readonly [CategoryKey, string])[];
  /**
   * Normal mode: opening balances, home-side positive (debit side assets, credit side liabilities and equity).
   * Closing mode: the 前T/B in exam order, each row on the side it is printed (positive amounts).
   */
  readonly opening?: { readonly debits: Side; readonly credits: Side } | { readonly trial: readonly (readonly ['debit' | 'credit', string, number])[] };
  readonly lines: readonly Line[];
}

/** Build a book from a spec; throws on unknown names or an unbalanced opening (caught by the tests). */
export const buildBook = (spec: BookSpec): Book => {
  const withAccounts = (spec.accounts ?? []).reduce(
    (b, [category, name]) => bookReducer(b, { type: 'account/add', id: newAccountId(), name, category }),
    presetBook(spec.mode),
  );
  const start = spec.opening ?? { debits: [], credits: [] };
  const id = (name: string) => {
    const a = withAccounts.accounts.find((x) => x.name === name);
    if (!a) throw new Error(`Unknown sample account: ${name}`);
    return a.id;
  };
  const side = (s: Side) => s.map(([name, amount]) => ({ accountId: id(name), amount }));
  const draft = (s: Side) => s.map(([name, amount]) => ({ accountId: id(name), amount: String(amount) }));
  // Through the form's own rules, so a sample can never hold an unbalanced opening.
  const opening =
    'trial' in start
      ? parseTrial(
          withAccounts,
          start.trial.map(([side, name, amount]) => ({
            accountId: id(name),
            debit: side === 'debit' ? String(amount) : '',
            credit: side === 'credit' ? String(amount) : '',
          })),
        )
      : parseOpening(withAccounts, { debits: draft(start.debits), credits: draft(start.credits) });
  if (!opening.ok) throw new Error(`Invalid sample opening: ${opening.error}`);
  return {
    title: spec.title ?? '',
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
const SHOP = {
  mode: 'normal',
  title: '雑貨店の1か月（2期目）',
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
} satisfies BookSpec;

/**
 * A year-end adjustment problem in the style of 簿記3級 第3問 (original figures): a 24-row 前T/B and
 * nine adjustments — cash over/short, cost of sales, allowance, depreciation, unused stamps, prepaid rent,
 * accrued interest, unearned commission and income taxes. Net income comes to 256,200.
 */
const CLOSING = {
  mode: 'closing',
  title: '商品販売業の決算整理',
  accounts: [],
  opening: {
    trial: [
      ['debit', '現金', 181_000],
      ['debit', '現金過不足', 5_000],
      ['debit', '当座預金', 1_780_000],
      ['debit', '売掛金', 900_000],
      ['credit', '貸倒引当金', 9_000],
      ['debit', '繰越商品', 320_000],
      ['debit', '仮払法人税等', 60_000],
      ['debit', '備品', 1_200_000],
      ['credit', '減価償却累計額', 450_000],
      ['credit', '買掛金', 620_000],
      ['credit', '借入金', 600_000],
      ['credit', '資本金', 2_000_000],
      ['credit', '繰越利益剰余金', 396_000],
      ['credit', '売上', 7_250_000],
      ['credit', '受取手数料', 84_000],
      ['debit', '仕入', 4_200_000],
      ['debit', '給料', 1_680_000],
      ['debit', '支払家賃', 660_000],
      ['debit', '保険料', 72_000],
      ['debit', '通信費', 96_000],
      ['debit', '水道光熱費', 138_000],
      ['debit', '消耗品費', 54_000],
      ['debit', '租税公課', 45_000],
      ['debit', '支払利息', 18_000],
    ],
  },
  lines: [
    {
      debits: [['通信費', 3_000], ['雑損', 2_000]],
      credits: [['現金過不足', 5_000]],
      description: '現金過不足 5,000円のうち 3,000円は通信費の記入漏れ、残りは原因不明',
    },
    ['仕入', '繰越商品', 320_000, '期首商品棚卸高を仕入勘定へ振り替え'],
    ['繰越商品', '仕入', 380_000, '期末商品棚卸高 380,000円を繰越商品勘定へ'],
    ['貸倒引当金繰入', '貸倒引当金', 9_000, '売掛金の期末残高に2%の貸倒引当金（差額補充法）'],
    ['減価償却費', '減価償却累計額', 150_000, '備品の減価償却（定額法、耐用年数8年、残存価額ゼロ）'],
    ['貯蔵品', '租税公課', 7_000, '収入印紙の未使用分'],
    ['前払費用', '支払家賃', 110_000, '支払家賃のうち次期分'],
    ['支払利息', '未払費用', 6_000, '借入金の利息の未払分'],
    ['受取手数料', '前受収益', 12_000, '受取手数料のうち次期分'],
    {
      debits: [['法人税等', 109_800]],
      credits: [['仮払法人税等', 60_000], ['未払法人税等', 49_800]],
      description: '法人税等 109,800円を計上、中間納付額を差し引く',
    },
  ],
} satisfies BookSpec;

export const SAMPLES: readonly Sample[] = [
  {
    key: 'shop',
    mode: 'normal',
    label: SHOP.title,
    description: '開始残高・複合仕訳などを含む21件の仕訳データです。',
    book: () => buildBook(SHOP),
  },
  {
    key: 'closing',
    mode: 'closing',
    label: CLOSING.title,
    description: '前T/B 24行と、現金過不足・売上原価・貸倒引当金・減価償却・経過勘定・法人税等など9項目の決算整理仕訳です。',
    book: () => buildBook(CLOSING),
  },
];
