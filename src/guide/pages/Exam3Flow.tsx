import { useMemo } from 'react';
import { buildBook } from '../../domain/samples';
import { PreTrialPage, WorksheetPage } from '../../ui/reports/ClosingPages';
import { AFTER_CLOSING, BEFORE_CLOSING } from '../examples';
import { Figure, noop, SampleLinks } from '../parts';

/** 第3問 reviewed in closing mode: the 前T/B rebuilds the problem, the adjustments are the answer. */
export function Exam3Flow() {
  const before = useMemo(() => buildBook(BEFORE_CLOSING), []);
  const after = useMemo(() => buildBook(AFTER_CLOSING), []);
  return (
    <>
      <p>
        第3問は、決算整理前残高試算表（前T/B）と決算整理事項から、精算表や財務諸表を作る問題です。ponacct では、解いた問題の前T/Bを入力して問題を再現し、決算整理仕訳を考えて入力することで復習します。ヘッダーで<strong>決算整理モード</strong>に切り替えて使います。決算整理モードのデータは通常モードとは別に保存されるので、通常モードで入力した仕訳はそのまま残ります。
      </p>

      <h2 id="steps">復習の流れ</h2>
      <ol className="guide-steps">
        <li>
          <strong>前T/Bを入力して、問題を再現します。</strong>ヘッダーの「前T/B」で、問題の前T/Bを上から順に入力します。1行に科目を1つ選び、借方か貸方のどちらかに金額を入れます。貸倒引当金・減価償却累計額などの控除科目も、問題と同じく貸方に入れます。借方合計と貸方合計が一致すると保存できます。帳票の「前T/B」で、問題と同じになっているか確かめます。
        </li>
        <li>
          <strong>決算整理仕訳を考えて入力します。</strong>決算整理事項を1つずつ読み、仕訳を考えて入力します（<a href="#guide/exam-3-recipes">決算整理仕訳のレシピ</a>）。第3問で問われているのは、この決算整理仕訳です。仕訳が正しければ、あとの集計は ponacct が引き受けます。
        </li>
        <li>
          <strong>答案と照らし合わせます。</strong>答案の形式に合わせて、「精算表」「後T/B」（決算整理後残高試算表）「損益」「貸借」のいずれかで確かめます。後T/Bでは、決算整理で金額が変わった科目と、新しく使った科目に札が付きます。合わないところがあれば、その科目の元帳を開いて、どの決算整理仕訳が効いているかを追えます。
        </li>
      </ol>

      <h2 id="formats">答案の形式が違っても、考え方は同じ</h2>
      <p>
        第3問の答案は、精算表、後T/B、損益計算書・貸借対照表のいずれかの形式で出題されます。形式は違っても、<strong>前T/Bに決算整理仕訳を加えて集計する</strong>という考え方は同じです。ponacct では、同じ前T/Bと決算整理仕訳から、どの形式の帳票も作られます。形式ごとに解き方を覚えるのではなく、決算整理仕訳を正しく考えられるかどうかに集中して復習できます。
      </p>
      <p>
        決算整理モードの勘定科目には、第3問によく出る科目が最初から用意されています。決算整理仕訳の一覧の上で「前T/B」に切り替えると、帳票の後T/Bや精算表と並べて比べられます。
      </p>

      <h2 id="pre-trial">例：前T/B</h2>
      <p>問題の前T/Bを入力すると、帳票の「前T/B」はこのようになります。</p>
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
