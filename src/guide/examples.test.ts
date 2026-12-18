import { describe, expect, it } from 'vitest';
import { balanceSheet, cashOverShortLeft, generalLedger, incomeStatement, postTrial, preTrial, worksheet } from '../domain/reports';
import { buildBook } from '../domain/samples';
import { DEFAULT_VIEW, parseSaved, serialize } from '../domain/storage';
import type { Book } from '../domain/types';
import { AFTER_CLOSING, BAD_DEBT, BASIC, BEFORE_CLOSING, CASH_OVER_SHORT, COLORFUL_CLOSING, CORRECTION, DISPOSAL, FIRST_STEPS, HERO, NEW_ACCOUNTS, NOTE_LOAN, PICKING, PREPAID_RENT, SALES_TAX } from './examples';

const byName = (b: Book, name: string) => b.accounts.find((a) => a.name === name)!.id;
const balanceOf = (b: Book, name: string) => generalLedger(b, byName(b, name))!.balance;

describe('guide examples', () => {
  it('build, survive validation and balance', () => {
    for (const spec of [HERO, PICKING, COLORFUL_CLOSING, FIRST_STEPS, NEW_ACCOUNTS, PREPAID_RENT, BASIC, BEFORE_CLOSING, AFTER_CLOSING, CASH_OVER_SHORT, CORRECTION, DISPOSAL, SALES_TAX, BAD_DEBT, NOTE_LOAN]) {
      const b = buildBook(spec);
      const mode = spec.mode ?? 'normal';
      expect(parseSaved(JSON.parse(serialize({ book: b, view: DEFAULT_VIEW })), mode)?.book).toEqual(b);
      const bs = balanceSheet(b);
      expect(bs.debitTotal).toBe(bs.creditTotal);
    }
  });

  it('end the first steps with the balance the entry page describes', () => {
    const b = buildBook(FIRST_STEPS);
    expect(balanceOf(b, '普通預金')).toBe(1_100_000);
    expect(incomeStatement(b).netIncome).toBe(100_000);
  });

  it('leave a year of rent and four months carried forward, as the posting page says', () => {
    const b = buildBook(PREPAID_RENT);
    expect(balanceOf(b, '受取家賃')).toBe(-120_000); // debit-positive: a credit balance
    expect(balanceOf(b, '前受家賃')).toBe(-40_000);
  });

  it('clear the cash difference and leave the unpaid tax on the landing page', () => {
    const b = buildBook(COLORFUL_CLOSING);
    expect(balanceOf(b, '現金過不足')).toBe(0);
    expect(balanceOf(b, '未払法人税等')).toBe(-70_000);
    expect(balanceOf(b, '仮払法人税等')).toBe(0);
  });

  it('enter the pre-closing trial balance of the exercise as the text describes', () => {
    const b = buildBook(BEFORE_CLOSING);
    const t = preTrial(b);
    expect(t.rows).toHaveLength(17);
    expect(t.total).toEqual({ debit: 2_650_000, credit: 2_650_000 });
    expect(incomeStatement(b).netIncome).toBe(130_000);
  });

  it('closes to the figures the recipes quote', () => {
    const b = buildBook(AFTER_CLOSING);
    expect(balanceOf(b, '仕入')).toBe(880_000);
    expect(balanceOf(b, '貸倒引当金')).toBe(-6_000);
    expect(incomeStatement(b).netIncome).toBe(106_000);
    const bs = balanceSheet(b);
    expect(bs.equity.items.find((i) => i.account.name === '繰越利益剰余金')?.value).toBe(234_000);
    // The worksheet's P/L columns agree with the income statement.
    expect(worksheet(b).netIncome).toBe(106_000);
  });

  it('clears 現金過不足 by the adjusting entry', () => {
    const b = buildBook(CASH_OVER_SHORT);
    expect(cashOverShortLeft({ ...b, journals: [] })).toBe(3_000);
    expect(cashOverShortLeft(b)).toBe(0);
    expect(postTrial(b).rows.map((r) => r.account.name)).toEqual(['現金', '現金過不足', '資本金', '通信費', '雑損']);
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
