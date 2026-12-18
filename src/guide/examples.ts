// Example books for the guide, by account name. Each must build and balance (examples.test.ts).

import { presetBook } from '../domain/book';
import type { BookSpec } from '../domain/samples';
import type { Book } from '../domain/types';

/** Nothing but the preset accounts: for typing the first entries yourself. */
export const emptyBook = (): Book => presetBook();

/** The landing page's first picture: a purchase, then a sale, in the order a business makes them. */
export const HERO: BookSpec = {
  lines: [
    ['仕入', '買掛金', 30_000, '商品を掛けで仕入れ'],
    ['現金', '売上', 50_000, '商品を現金で販売'],
  ],
};

/** The landing page's picker: an advance received earlier, applied to a sale (the debit is a liability decreasing). */
export const PICKING: BookSpec = {
  lines: [['前受金', '売上', 30_000, '前受金を充当して商品を引き渡し']],
};

/**
 * Two year-end adjustments of many colors for the landing page: 現金過不足 (a credit balance, partly explained) and
 * 法人税等 after the interim payment. 雑益 is not in the closing preset, so it is added here.
 */
export const COLORFUL_CLOSING: BookSpec = {
  mode: 'closing',
  accounts: [['revenue', '雑益']],
  opening: {
    trial: [
      ['debit', '現金', 100_000],
      ['debit', '仮払法人税等', 50_000],
      ['credit', '現金過不足', 5_000],
      ['credit', '資本金', 145_000],
    ],
  },
  lines: [
    {
      debits: [['現金過不足', 5_000]],
      credits: [['受取手数料', 3_000], ['雑益', 2_000]],
      description: '現金過不足のうち 3,000 は受取手数料の記入漏れ、残りは原因不明',
    },
    {
      debits: [['法人税等', 120_000]],
      credits: [['仮払法人税等', 50_000], ['未払法人税等', 70_000]],
      description: '法人税等を計上し、中間納付分を差し引く',
    },
  ],
};

/** The first three entries of a new business, as the entry page walks through them. */
export const FIRST_STEPS: BookSpec = {
  lines: [
    ['普通預金', '資本金', 1_000_000, '開業資金を元入れ'],
    ['仕入', '普通預金', 200_000, '商品を仕入れ、預金から支払い'],
    ['普通預金', '売上', 300_000, '商品を販売し、代金は預金に入金'],
  ],
};

/** Accounts a textbook brings that the preset lacks, added to the category the reader chose. */
export const NEW_ACCOUNTS: BookSpec = {
  accounts: [
    ['asset', '受取手形'],
    ['expense', '支払保険料'],
  ],
  lines: [
    ['受取手形', '売上', 100_000, '商品を販売し、約束手形を受け取り'],
    ['支払保険料', '普通預金', 24_000, '火災保険料を預金から支払い'],
  ],
};

/**
 * 第2問's classic: rent received once a year on 8/1 for the next twelve months (120,000), in a year from 4/1 to 3/31.
 * The four months to 7/31 belong to the next year, so 40,000 comes in as 前受家賃 and goes out again at the year end.
 */
export const PREPAID_RENT: BookSpec = {
  accounts: [
    ['liability', '前受家賃'],
    ['revenue', '受取家賃'],
  ],
  opening: {
    debits: [['普通預金', 500_000]],
    credits: [['前受家賃', 40_000], ['資本金', 460_000]],
  },
  lines: [
    ['前受家賃', '受取家賃', 40_000, '4/1 前期の前受家賃を再振替'],
    ['普通預金', '受取家賃', 120_000, '8/1 1年分の家賃を受け取り'],
    ['受取家賃', '前受家賃', 40_000, '3/31 次期分（4か月分）を前受家賃へ'],
  ],
};

/** A short first month: single and compound entries reaching every report. */
export const BASIC: BookSpec = {
  lines: [
    ['普通預金', '資本金', 1_000_000, '開業資金を元入れ'],
    ['仕入', '買掛金', 300_000, '商品を掛けで仕入れ'],
    { debits: [['売掛金', 300_000], ['現金', 100_000]], credits: [['売上', 400_000]], description: '商品を販売、一部は現金で受け取り' },
    { debits: [['給料', 120_000]], credits: [['預り金', 8_000], ['普通預金', 112_000]], description: '源泉所得税を差し引いて給料を支払い' },
    ['買掛金', '普通預金', 200_000, '買掛金の支払い'],
    ['普通預金', '売掛金', 150_000, '売掛金の入金'],
  ],
};

/**
 * 決算整理前残高試算表 of an exam-style question, entered as the 前T/B of closing mode (whose preset already has
 * 繰越商品, the contra accounts and the accounts the adjustments use). Rows in exam order, each on its printed side.
 */
export const BEFORE_CLOSING: BookSpec = {
  mode: 'closing',
  opening: {
    trial: [
      ['debit', '現金', 120_000],
      ['debit', '普通預金', 480_000],
      ['debit', '売掛金', 300_000],
      ['credit', '貸倒引当金', 2_000],
      ['debit', '繰越商品', 60_000],
      ['debit', '備品', 400_000],
      ['credit', '減価償却累計額', 100_000],
      ['credit', '買掛金', 200_000],
      ['credit', '借入金', 300_000],
      ['credit', '資本金', 500_000],
      ['credit', '繰越利益剰余金', 128_000],
      ['credit', '売上', 1_400_000],
      ['credit', '受取手数料', 20_000],
      ['debit', '仕入', 900_000],
      ['debit', '給料', 240_000],
      ['debit', '支払家賃', 120_000],
      ['debit', '通信費', 30_000],
    ],
  },
  lines: [],
};

/** The year-end adjustments of the exercise, in the order the recipes explain them. */
export const CLOSING_ENTRIES: BookSpec['lines'] = [
  ['仕入', '繰越商品', 60_000, '売上原価：期首商品を仕入へ'],
  ['繰越商品', '仕入', 80_000, '売上原価：期末商品を繰越商品へ'],
  ['貸倒引当金繰入', '貸倒引当金', 4_000, '貸倒引当金の設定（差額補充）'],
  ['減価償却費', '減価償却累計額', 50_000, '備品の減価償却（間接法）'],
  ['前払費用', '支払家賃', 30_000, '家賃の前払分を繰り延べ'],
  ['給料', '未払費用', 20_000, '給料の未払分を見越し計上'],
];

/** 現金過不足 left in the 前T/B (cash short by 3,000), cleared at year-end: 2,000 found, the rest unexplained. */
export const CASH_OVER_SHORT: BookSpec = {
  mode: 'closing',
  opening: {
    trial: [
      ['debit', '現金', 97_000],
      ['debit', '現金過不足', 3_000],
      ['credit', '資本金', 100_000],
    ],
  },
  lines: [
    {
      debits: [['通信費', 2_000], ['雑損', 1_000]],
      credits: [['現金過不足', 3_000]],
      description: '現金過不足のうち 2,000 は通信費の記入漏れ、残りは原因不明',
    },
  ],
};

export const AFTER_CLOSING: BookSpec = { ...BEFORE_CLOSING, lines: [...BEFORE_CLOSING.lines, ...CLOSING_ENTRIES] };

/** A wrong entry and the two ways to correct it. */
export const CORRECTION: BookSpec = {
  lines: [
    ['現金', '売掛金', 50_000, '【誤】普通預金への入金を現金で記帳'],
    ['売掛金', '現金', 50_000, '訂正①：誤った仕訳を取り消す（逆仕訳）'],
    ['普通預金', '売掛金', 50_000, '訂正①：正しい仕訳を入れ直す'],
    ['普通預金', '現金', 50_000, '訂正②：差額だけを直す'],
  ],
};

/** Selling a used fixed asset below its book value. */
/** 第1問: a sale with consumption tax, booked net of tax. */
export const SALES_TAX: BookSpec = {
  accounts: [['liability', '仮受消費税']],
  lines: [
    {
      debits: [['売掛金', 110_000]],
      credits: [['売上', 100_000], ['仮受消費税', 10_000]],
      description: '商品100,000（税抜）を掛けで販売。消費税は10%',
    },
  ],
};

/** 第1問: a bad debt larger than the allowance; the shortfall is 貸倒損失. */
export const BAD_DEBT: BookSpec = {
  accounts: [
    ['asset', '貸倒引当金'],
    ['expense', '貸倒損失'],
  ],
  lines: [
    {
      debits: [['貸倒引当金', 30_000], ['貸倒損失', 20_000]],
      credits: [['売掛金', 50_000]],
      description: '前期に発生した売掛金50,000が貸倒れ。貸倒引当金の残高は30,000',
    },
  ],
};

/** 第1問: a loan against a promissory note, then its interest. */
export const NOTE_LOAN: BookSpec = {
  accounts: [['asset', '手形貸付金']],
  lines: [
    ['手形貸付金', '普通預金', 700_000, '取引先に700,000を貸し付け、約束手形を受け取り。普通預金から振り込み'],
    ['現金', '受取利息', 42_000, '貸付金の利息42,000を現金で受け取り'],
  ],
};

export const DISPOSAL: BookSpec = {
  accounts: [
    ['asset', '減価償却累計額'],
    ['expense', '固定資産売却損'],
  ],
  lines: [
    {
      debits: [['減価償却累計額', 150_000], ['普通預金', 200_000], ['固定資産売却損', 50_000]],
      credits: [['備品', 400_000]],
      description: '備品（取得原価400,000、減価償却累計額150,000）を200,000で売却',
    },
  ],
};
