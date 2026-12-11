import { CATEGORIES, CATEGORY, OPPOSITE, SIDE_LABEL, STATEMENT_LABEL, effect, type CategoryKey, type Side } from '../../domain/categories';
import { Badge } from '../../ui/Badge';
import { yen } from '../../ui/format';

/** One example account per category, for the legend. */
const EXAMPLE: Record<CategoryKey, string> = { asset: '現金', liability: '買掛金', equity: '資本金', revenue: '売上', expense: '仕入' };

interface Example {
  readonly debit: readonly [string, CategoryKey];
  readonly credit: readonly [string, CategoryKey];
  readonly amount: number;
  readonly description: string;
}

/** Entries whose badges show each combination of increase and decrease. */
const EXAMPLES: readonly Example[] = [
  { debit: ['現金', 'asset'], credit: ['売上', 'revenue'], amount: 50_000, description: '商品を現金で販売' },
  { debit: ['仕入', 'expense'], credit: ['買掛金', 'liability'], amount: 30_000, description: '商品を掛けで仕入れ' },
  { debit: ['買掛金', 'liability'], credit: ['普通預金', 'asset'], amount: 30_000, description: '買掛金を預金から支払い' },
  { debit: ['売上', 'revenue'], credit: ['現金', 'asset'], amount: 5_000, description: '販売した商品の返品を受け、代金を返す' },
];

const change = (category: CategoryKey, side: Side) =>
  `${CATEGORY[category].label}の${effect(category, side) > 0 ? '増加' : '減少'}`;

/** The visual language: color = category, shape = statement, fill = increase. Everything else builds on it. */
export function Badges() {
  return (
    <section id="badges" className="guide-section">
      <h2>バッジの読み方</h2>
      <p>
        ponacct では、勘定科目をすべてバッジで表します。<strong>色</strong>で5要素の分類、<strong>形</strong>で財務諸表、<strong>塗り</strong>で増減を表します。この3つを覚えれば、仕訳も帳票も同じルールで読めます。
      </p>

      <div className="guide-table-wrap">
        <table className="report-table guide-legend">
          <thead>
            <tr>
              <th>5要素（色）</th>
              <th>財務諸表（形）</th>
              <th>増える側</th>
              <th className="center">増加（塗り）</th>
              <th className="center">減少（枠だけ）</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((c) => (
              <tr key={c.key}>
                <td><Badge name={c.label} category={c.key} /></td>
                <td>{`${STATEMENT_LABEL[c.statement]}・${c.statement === 'BS' ? '四角' : '丸'}`}</td>
                <td>{SIDE_LABEL[c.home]}</td>
                <td className="center"><Badge name={EXAMPLE[c.key]} category={c.key} side={c.home} /></td>
                <td className="center"><Badge name={EXAMPLE[c.key]} category={c.key} side={OPPOSITE[c.home]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="guide-points">
        <li>
          <strong>色</strong>：資産・負債・純資産・収益・費用の5色です。どの科目がどの分類かを、名前を読む前に色で見分けられます。
        </li>
        <li>
          <strong>形</strong>：貸借対照表（B/S）の科目は四角、損益計算書（P/L）の科目は丸です。
        </li>
        <li>
          <strong>塗り</strong>：科目が増える側（ホームポジション）に置かれると塗りつぶし、反対側に置かれると枠だけになります。たとえば資産は借方で増えるので、借方に置けば塗り、貸方に置けば枠だけです。
        </li>
        <li>
          帳票でも同じルールです。残高がマイナス（増える側と逆）になった科目は枠だけで表示されるので、現金のマイナスのような「ありえない残高」にすぐ気づけます。
        </li>
        <li>
          点線のバッジ（<span className="badge badge--plug">諸口</span> <span className="badge badge--plug">当期純利益</span>）は勘定科目ではなく、帳票の上での区分や差額を表します。
        </li>
      </ul>

      <h3>仕訳で見る</h3>
      <p>同じ科目でも、置く側によって塗りと枠だけが変わります。</p>
      <ol className="guide-examples">
        {EXAMPLES.map((x) => (
          <li key={x.description}>
            <div className="guide-entry">
              <Badge name={x.debit[0]} category={x.debit[1]} side="debit" />
              <Badge name={x.credit[0]} category={x.credit[1]} side="credit" />
              <span className="num">{yen(x.amount)}円</span>
              <span className="guide-entry-desc">{x.description}</span>
            </div>
            <p className="guide-entry-note">
              借方＝{change(x.debit[1], 'debit')} ／ 貸方＝{change(x.credit[1], 'credit')}
            </p>
          </li>
        ))}
      </ol>

      <p className="guide-tip">
        色はヘッダーの「表示」で変えられます（色覚配慮・グレースケール・自分で選ぶ5色など）。アプリの画面とこのガイドは同じ設定を使うので、どちらで変えてももう一方に反映されます。
      </p>
    </section>
  );
}
