import { useMemo } from 'react';
import { buildBook } from '../../domain/samples';
import { PreTrialPage, WorksheetPage } from '../../ui/reports/ClosingPages';
import { AFTER_CLOSING, BEFORE_CLOSING } from '../examples';
import { Figure, noop, SampleLinks } from '../parts';

/** 第3問: from the 前T/B through the adjustments to the worksheet and statements, in closing mode. */
export function Exam3Flow() {
  const before = useMemo(() => buildBook(BEFORE_CLOSING), []);
  const after = useMemo(() => buildBook(AFTER_CLOSING), []);
  return (
    <>
      <p>
        第3問は、決算整理前残高試算表（前T/B）と決算整理事項から、精算表や損益計算書・貸借対照表を作る問題です。ヘッダーで<strong>決算整理モード</strong>に切り替えて解きます。決算整理モードのデータは通常モードとは別に保存されるので、通常モードで入力した仕訳はそのまま残ります。
      </p>

      <h2 id="steps">解く流れ</h2>
      <ol className="guide-steps">
        <li>
          ヘッダーの「前T/B」で、問題の前T/Bを上から順に入力します。1行に科目を1つ選び、借方か貸方のどちらかに金額を入れます。貸倒引当金・減価償却累計額などの控除科目も、問題と同じく貸方に入れます。借方合計と貸方合計が一致すると保存できます。
        </li>
        <li>右側の「前T/B」で、問題の前T/Bと同じになっているか確かめます。</li>
        <li>左側で決算整理仕訳を入力します（<a href="#guide/exam-3-recipes">決算整理仕訳のレシピ</a>）。</li>
        <li>
          「精算表」で、試算表欄・修正記入欄・損益計算書欄・貸借対照表欄を答案と照らし合わせます。続く「後T/B」（決算整理後残高試算表）では、決算整理で金額が変わった科目と、新しく使った科目に札が付きます。
        </li>
        <li>最後に「損益」「貸借」で財務諸表を確かめます。</li>
      </ol>
      <p>
        決算整理モードの勘定科目には、第3問によく出る科目が最初から用意されています。左側の「前T/B」に切り替えると、右側の後T/Bや精算表と並べて比べられます。
      </p>

      <h2 id="pre-trial">例：前T/B</h2>
      <p>問題の前T/Bを入力すると、右側の「前T/B」はこのようになります。</p>
      <Figure mode="closing">
        <PreTrialPage book={before} onAccount={noop} />
      </Figure>

      <h2 id="worksheet">例：精算表</h2>
      <p>
        決算整理仕訳（売上原価・貸倒引当金・減価償却・経過勘定）を入力したあとの精算表です。修正記入欄に決算整理仕訳が集まり、当期純利益は 106,000 になります。
      </p>
      <Figure mode="closing">
        <WorksheetPage book={after} onAccount={noop} />
      </Figure>

      <h2 id="try">アプリで試す</h2>
      <p>サンプル「商品販売業の決算整理」で、前T/Bから財務諸表までの流れを実際に追えます。</p>
      <SampleLinks only="closing" />
    </>
  );
}
