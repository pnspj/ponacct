import { CATEGORY, type CategoryKey } from '../../domain/categories';
import { Badge } from '../../ui/Badge';
import { NEW_ACCOUNTS } from '../examples';
import { Entries, Tip } from '../parts';

/** Accounts to place, with the answer folded away. */
const QUIZ: readonly (readonly [string, CategoryKey, string?])[] = [
  ['支払手形', 'liability'],
  ['前払金', 'asset', '代金の一部を先に払った分。あとで商品を受け取る権利'],
  ['受取家賃', 'revenue'],
  ['未収入金', 'asset', '商品以外のものを売って、まだ受け取っていない代金'],
  ['仮受金', 'liability', '内容がわからないまま受け取ったお金。あとで正しい科目に振り替える'],
  ['租税公課', 'expense', '固定資産税や印紙税など'],
];

/** For beginners: learn where each account belongs by placing it yourself. */
export function Roles() {
  return (
    <>
      <p>
        簿記を学び始めたばかりのころは、勘定科目が資産・負債・純資産・収益・費用のどれにあたるかを覚えるのが最初の山です。ponacct では、教材の仕訳を書き写しながら、科目の役割を色と形で覚えていけます。
      </p>

      <h2 id="copy">教材の仕訳を入力してみる</h2>
      <p>
        テキストの例題や問題集の仕訳を、そのまま入力してみます。科目を選ぶたびにバッジの色で区分が、「借方＝資産の増加」のような説明で増減がわかります。同じ科目でも、借方に置くか貸方に置くかで塗りと枠だけが入れ替わるので、「この科目はどちら側で増えるのか」が自然に目に入ります（<a href="#guide/badges">バッジの読み方</a>）。
      </p>

      <h2 id="add">足りない科目は、自分で区分を選んで追加する</h2>
      <p>
        最初の一覧にない科目が出てきたら、選択リストの区分の末尾にある「＋」から追加します。このとき、<strong>どの区分に追加するかを自分で決める</strong>ことになります。これが、科目の役割を考えるよい練習になります。
      </p>
      <p>たとえば「受取手形」は、あとで代金を受け取れる権利なので資産、「支払保険料」は、保険のために払ったお金なので費用です。</p>
      <Entries spec={NEW_ACCOUNTS} />
      <ul className="guide-points">
        <li>迷ったら、テキストの勘定科目の一覧や、その科目が財務諸表のどこに出てくるかを確かめます。</li>
        <li>区分はあとから変えられません。間違えたら、正しい区分に追加し直し、間違えた科目は使っていなければ「勘定科目」の一覧から削除できます（<a href="#guide/account-list">勘定科目の管理</a>）。</li>
        <li>追加した科目は、仕訳・元帳・試算表・財務諸表のどこでも、その区分の色と形で表示されます。</li>
      </ul>

      <h2 id="quiz">練習：どの区分？</h2>
      <p>次の科目を追加するとしたら、どの区分を選びますか。「答え」を開くと、追加したときのバッジが出ます。</p>
      <ul className="guide-quiz">
        {QUIZ.map(([name, category, note]) => (
          <li key={name}>
            <details>
              <summary>
                <strong>{name}</strong> <span className="guide-quiz-open">答え</span>
              </summary>
              <p>
                <Badge name={name} category={category} /> {CATEGORY[category].label}
                {note && <span className="guide-quiz-note">：{note}</span>}
              </p>
            </details>
          </li>
        ))}
      </ul>

      <Tip>
        色は、教科書やノートのマーカーに合わせて変えられます。いつも同じ色で目にしていると、区分が色として身につきます（<a href="#guide/display">表示と配色</a>）。
      </Tip>
    </>
  );
}
