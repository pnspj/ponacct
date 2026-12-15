import { describe, expect, it } from 'vitest';
import { generalLedger, balanceSheet, incomeStatement, trialBalance } from '../domain/reports';
import { buildBook } from '../domain/samples';
import { DEFAULT_VIEW, parseSaved, serialize } from '../domain/storage';
import type { Book } from '../domain/types';
import { AFTER_CLOSING, BASIC, BEFORE_CLOSING, CORRECTION, DISPOSAL } from './examples';

const byName = (b: Book, name: string) => b.accounts.find((a) => a.name === name)!.id;
const balanceOf = (b: Book, name: string) => generalLedger(b, byName(b, name))!.balance;

describe('guide examples', () => {
  it('build, survive validation and balance', () => {
    for (const spec of [BASIC, BEFORE_CLOSING, AFTER_CLOSING, CORRECTION, DISPOSAL]) {
      const b = buildBook(spec);
      expect(parseSaved(JSON.parse(serialize({ book: b, view: DEFAULT_VIEW })))?.book).toEqual(b);
      const bs = balanceSheet(b);
      expect(bs.debitTotal).toBe(bs.creditTotal);
    }
  });

  it('enter the pre-closing trial balance of the exercise as the text describes', () => {
    const b = buildBook(BEFORE_CLOSING);
    const t = trialBalance(b);
    expect([t.debitBalance, t.creditBalance]).toEqual([2_650_000, 2_650_000]);
    // 繰越利益剰余金 is back to the question's amount once the P/L balances are moved out.
    expect(balanceOf(b, '繰越利益剰余金')).toBe(-128_000);
    expect(balanceOf(b, '売上')).toBe(-1_400_000);
    expect(incomeStatement(b).netIncome).toBe(130_000);
  });

  it('closes to the figures the recipes quote', () => {
    const b = buildBook(AFTER_CLOSING);
    expect(balanceOf(b, '仕入')).toBe(880_000);
    expect(balanceOf(b, '貸倒引当金')).toBe(-6_000);
    expect(incomeStatement(b).netIncome).toBe(106_000);
    const bs = balanceSheet(b);
    expect(bs.equity.items.find((i) => i.account.name === '繰越利益剰余金')?.value).toBe(234_000);
  });

  it('corrects the wrong entry to the same balances either way', () => {
    const b = buildBook(CORRECTION);
    const firstThree = { ...b, journals: b.journals.slice(0, 3) };
    const wrongAndDiff = { ...b, journals: [b.journals[0]!, b.journals[3]!] };
    for (const name of ['現金', '普通預金', '売掛金']) {
      expect(balanceOf(firstThree, name)).toBe(balanceOf(wrongAndDiff, name));
    }
    expect(balanceOf(firstThree, '現金')).toBe(0);
  });
});
