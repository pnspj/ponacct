import { Badge } from '../../ui/Badge';
import { NEW_ACCOUNTS } from '../examples';
import { PickingFigure, Tip } from '../parts';

/** The account picker and adding an account on the spot. */
export function Accounts() {
  return (
    <>
      <p>
        勘定科目の選択リストは、資産・負債・純資産・収益・費用の5要素ごとに分かれて並んでいます。どの科目も、いま選んでいる側（借方・貸方）に置いたときの見え方のバッジで表示されるので、区分と増減を見分けながら選べます。
      </p>
      <PickingFigure spec={NEW_ACCOUNTS} pick={1} categories={['asset', 'liability']} caption="借方科目の選択リスト（資産・負債の部分）。借方に置いたときの見え方（資産は増加、負債は減少）で並び、各区分の末尾に点線の「＋」があります" />

      <h2 id="add">その場で科目を追加する</h2>
      <p>
        使いたい科目がリストにないときは、各区分の末尾にある点線の「＋」を押して科目名を入れます。その区分に科目が加わり、そのまま選ばれた状態になります。
      </p>
      <p>
        区分を選んで追加するので、新しい科目でも最初から色と形が決まっています。たとえば「支払保険料」を費用に追加すると <Badge name="支払保険料" category="expense" />、「受取手形」を資産に追加すると <Badge name="受取手形" category="asset" /> のバッジになります。上の図の資産の末尾にある受取手形は、こうして追加した科目です。
      </p>
      <Tip>
        どの区分に追加するかを自分で決めることは、科目の役割を覚えるよい練習になります（<a href="#guide/roles">勘定科目の役割を覚える</a>）。
      </Tip>

      <h2 id="manage">名前の変更・並び替え・削除</h2>
      <p>
        追加した科目の名前の変更、並び替え、削除は、ヘッダーの「勘定科目」から行います（<a href="#guide/account-list">勘定科目の管理</a>）。
      </p>
    </>
  );
}
