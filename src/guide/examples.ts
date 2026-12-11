// Example books for the guide, by account name. Each must build and balance (examples.test.ts).

import { presetBook } from '../domain/book';
import type { BookSpec } from '../domain/samples';
import type { Book } from '../domain/types';

/** Nothing but the preset accounts: for typing the first entries yourself. */
export const emptyBook = (): Book => presetBook();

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

/** Accounts a year-end exercise needs beyond the preset (contra accounts are registered as assets). */
const CLOSING_ACCOUNTS: BookSpec['accounts'] = [
  ['asset', '繰越商品'],
  ['asset', '貸倒引当金'],
  ['asset', '減価償却累計額'],
  ['liability', '未払費用'],
  ['expense', '貸倒引当金繰入'],
  ['expense', '減価償却費'],
];

/**
 * 決算整理前残高試算表 of an exam-style question, entered in two steps: the B/S accounts as the opening balance
 * (繰越利益剰余金 raised by the P/L balance, 130,000), then two entries that move the P/L balances out of it.
 */
export const BEFORE_CLOSING: BookSpec = {
  accounts: CLOSING_ACCOUNTS,
  opening: {
    debits: [
      ['現金', 120_000],
      ['普通預金', 480_000],
      ['売掛金', 300_000],
      ['繰越商品', 60_000],
      ['備品', 400_000],
      ['貸倒引当金', -2_000],
      ['減価償却累計額', -100_000],
    ],
    credits: [
      ['買掛金', 200_000],
      ['借入金', 300_000],
      ['資本金', 500_000],
      ['繰越利益剰余金', 258_000],
    ],
  },
  lines: [
    {
      debits: [['繰越利益剰余金', 1_420_000]],
      credits: [['売上', 1_400_000], ['受取手数料', 20_000]],
      description: '整理前残高の入力：収益',
    },
    {
      debits: [['仕入', 900_000], ['給料', 240_000], ['支払家賃', 120_000], ['通信費', 30_000]],
      credits: [['繰越利益剰余金', 1_290_000]],
      description: '整理前残高の入力：費用',
    },
  ],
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
