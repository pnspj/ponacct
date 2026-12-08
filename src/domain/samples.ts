// Ready-made books for trying the reports without typing every entry.

import { presetBook } from './book';
import { newJournalId, type Book } from './types';

export interface Sample {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly book: () => Book;
}

/** [debit account, credit account, amount, description], by preset account name. */
type Line = readonly [string, string, number, string];

const fromLines = (lines: readonly Line[]): Book => {
  const preset = presetBook();
  const id = (name: string) => {
    const a = preset.accounts.find((x) => x.name === name);
    if (!a) throw new Error(`Unknown preset account: ${name}`);
    return a.id;
  };
  return {
    accounts: preset.accounts,
    journals: lines.map(([debit, credit, amount, description]) => ({
      id: newJournalId(),
      debitAccountId: id(debit),
      creditAccountId: id(credit),
      amount,
      description,
    })),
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

export const SAMPLES: readonly Sample[] = [
  {
    key: 'shop-month',
    label: '小売店の1か月',
    description: '開業・借入・仕入・販売・経費の支払いまで、18件の仕訳',
    book: () => fromLines(SHOP_MONTH),
  },
];
