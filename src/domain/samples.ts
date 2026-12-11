// Ready-made books for trying the reports without typing every entry.

import { presetBook } from './book';
import { newJournalId, type Book } from './types';

export interface Sample {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly book: () => Book;
}

/** [account, amount] by preset account name. */
type Side = readonly (readonly [string, number])[];

/** A single entry as [debit account, credit account, amount, description], or a compound one. */
type Line =
  | readonly [string, string, number, string]
  | { readonly debits: Side; readonly credits: Side; readonly description: string };

const fromLines = (lines: readonly Line[]): Book => {
  const preset = presetBook();
  const id = (name: string) => {
    const a = preset.accounts.find((x) => x.name === name);
    if (!a) throw new Error(`Unknown preset account: ${name}`);
    return a.id;
  };
  const side = (s: Side) => s.map(([name, amount]) => ({ accountId: id(name), amount }));
  return {
    accounts: preset.accounts,
    opening: [],
    journals: lines.map((line) => {
      const { debits, credits, description } = Array.isArray(line)
        ? { debits: [[line[0], line[2]]] as Side, credits: [[line[1], line[2]]] as Side, description: line[3] }
        : (line as Exclude<Line, readonly unknown[]>);
      return { id: newJournalId(), debits: side(debits), credits: side(credits), description };
    }),
  };
};

const SHOP_MONTH: readonly Line[] = [
  ['普通預金', '資本金', 1_000_000, '開業資金を元入れ'],
  ['現金', '普通預金', 100_000, '預金から引き出し'],
  ['備品', '未払金', 200_000, '陳列棚を後払いで購入'],
  ['普通預金', '借入金', 500_000, '銀行から借入'],
  ['仕入', '買掛金', 300_000, '商品を掛けで仕入れ'],
  ['売掛金', '売上', 450_000, '商品を掛けで販売'],
  ['現金', '売上', 80_000, '店頭で現金販売'],
  ['普通預金', '売掛金', 300_000, '売掛金の入金'],
  ['買掛金', '普通預金', 200_000, '買掛金の支払い'],
  ['未払金', '普通預金', 100_000, '陳列棚代の一部を支払い'],
  ['支払家賃', '普通預金', 60_000, '店舗の家賃'],
  ['給料', '普通預金', 90_000, 'アルバイト代'],
  ['水道光熱費', '現金', 12_000, '電気代'],
  ['通信費', '普通預金', 8_000, '電話・ネット代'],
  ['消耗品費', '現金', 5_000, '文房具'],
  ['旅費交通費', '現金', 4_500, '仕入先への交通費'],
  ['支払利息', '普通預金', 3_000, '借入金の利息'],
  ['普通預金', '受取利息', 12, '預金利息'],
];

const COMPOUND: readonly Line[] = [
  ['普通預金', '資本金', 1_000_000, '開業資金を元入れ'],
  ['普通預金', '借入金', 500_000, '銀行から借入'],
  ['現金', '普通預金', 200_000, '預金から引き出し'],
  { debits: [['仕入', 300_000]], credits: [['現金', 100_000], ['買掛金', 200_000]], description: '商品を仕入れ、一部を現金で支払い' },
  { debits: [['備品', 250_000], ['消耗品費', 10_000]], credits: [['普通預金', 260_000]], description: '陳列棚と文房具をまとめて購入' },
  { debits: [['売掛金', 300_000], ['現金', 150_000]], credits: [['売上', 450_000]], description: '商品を販売、一部は現金で受け取り' },
  ['現金', '前受金', 50_000, '注文の手付金を受け取り'],
  { debits: [['前受金', 50_000], ['売掛金', 100_000]], credits: [['売上', 150_000]], description: '注文の商品を引き渡し、手付金を充当' },
  { debits: [['給料', 200_000]], credits: [['預り金', 20_000], ['普通預金', 180_000]], description: '源泉所得税を差し引いて給料を支払い' },
  ['普通預金', '売掛金', 300_000, '売掛金の入金'],
  ['買掛金', '普通預金', 200_000, '買掛金の支払い'],
  {
    debits: [['支払家賃', 80_000], ['水道光熱費', 15_000], ['通信費', 8_000]],
    credits: [['普通預金', 103_000]],
    description: '家賃・光熱費・通信費の引き落とし',
  },
  { debits: [['借入金', 100_000], ['支払利息', 2_000]], credits: [['普通預金', 102_000]], description: '借入金の一部を利息とともに返済' },
];

export const SAMPLES: readonly Sample[] = [
  {
    key: 'shop-month',
    label: '小売店の1か月',
    description: '開業・借入・仕入・販売・経費の支払いまで、18件の仕訳',
    book: () => fromLines(SHOP_MONTH),
  },
  {
    key: 'compound',
    label: '複合仕訳の練習',
    description: '一部を現金で支払う仕入、源泉所得税の預り、利息付きの返済など、複合仕訳を含む13件',
    book: () => fromLines(COMPOUND),
  },
];
