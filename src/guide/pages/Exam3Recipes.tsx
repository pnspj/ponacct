import { AFTER_CLOSING, CASH_OVER_SHORT } from '../examples';
import { Entries } from '../parts';

// AFTER_CLOSING journal numbers: the adjustments, in the order the recipes explain them.
const COST_OF_SALES = [1, 2];
const BAD_DEBTS = [3];
const DEPRECIATION = [4];
const ACCRUALS = [5, 6];

/** The usual year-end adjustments, each with its entries as the history draws them. */
export function Exam3Recipes() {
  return (
    <>
      <p>
        決算整理モードの初期の勘定科目にない科目は、正しい区分に追加してから使います。控除科目（貸倒引当金・減価償却累計額）は、アプリの中では資産のマイナスとして扱います。貸借対照表では資産の中にマイナス・枠だけで表示され、元の資産から差し引かれていることが見てわかります。
      </p>
      <p>例の金額は「<a href="#guide/exam-3-flow">第3問：決算整理の流れ</a>」の前T/Bにもとづいています。</p>

      <h2 id="cost-of-sales">売上原価（三分法）</h2>
      <p>
        期首商品（前T/Bの繰越商品）を仕入へ、期末商品を繰越商品へ振り替えると、仕入の元帳の残高が売上原価になります。期末商品の仕訳では仕入が貸方に置かれ、枠だけ（費用の減少）で表示されます。
      </p>
      <Entries spec={AFTER_CLOSING} pick={COST_OF_SALES} />

      <h2 id="bad-debts">貸倒引当金（差額補充法）</h2>
      <p>
        売掛金 300,000 の 2% は 6,000 で、整理前の残高 2,000 との差額 4,000 を繰り入れます。貸倒引当金は貸方に置くので枠だけ、つまり資産を減らす向きです。
      </p>
      <Entries spec={AFTER_CLOSING} pick={BAD_DEBTS} />

      <h2 id="depreciation">減価償却（間接法）</h2>
      <p>
        減価償却費（費用）を計上し、同じ額を減価償却累計額に加えます。累計額は貸方に置かれて枠だけで表示され、備品の価値が減っていくことを表します。備品そのものの残高は取得原価のまま変わりません。
      </p>
      <Entries spec={AFTER_CLOSING} pick={DEPRECIATION} />

      <h2 id="accruals">経過勘定（繰延べと見越し）</h2>
      <p>
        前払いした家賃のうち来期の分は、前払費用（資産）に振り替えます。支払家賃が貸方に置かれて枠だけ（費用の減少）になります。まだ支払っていない今期の給料は、給料（費用）を増やし、未払費用（負債）を計上します。前受収益（負債）・未収収益（資産）も、同じ考え方で入力できます。
      </p>
      <Entries spec={AFTER_CLOSING} pick={ACCRUALS} />

      <h2 id="cash-over-short">現金過不足</h2>
      <p>
        前T/Bに「現金過不足」があるときは、決算整理で原因のわかった分を正しい科目に、残りを雑損（借方残高のとき）か雑収入（貸方残高のとき）に振り替え、残高を0にします。現金過不足は仮の勘定で、借方・貸方のどちらの残高もありえるので、色のない点線のバッジで表示され、勘定科目の一覧では現金の次に並びます。残高が残っているあいだは、精算表・後T/B・財務諸表の上部に警告が出ます。
      </p>
      <Entries spec={CASH_OVER_SHORT} />
    </>
  );
}
