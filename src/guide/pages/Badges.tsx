import type { ReactNode } from 'react';
import { CATEGORIES, CATEGORY, effect, type CategoryKey, type Side } from '../../domain/categories';
import { Badge } from '../../ui/Badge';
import { yen } from '../../ui/format';
import { Figure } from '../parts';

/** One example account per category. */
const EXAMPLE: Record<CategoryKey, string> = { asset: '現金', liability: '買掛金', equity: '資本金', revenue: '売上', expense: '仕入' };

/** Badges in a centered row, each over a short label. */
const Row = ({ items }: { items: readonly (readonly [ReactNode, string])[] }) => (
  <ul className="guide-badge-row">
    {items.map(([badge, label]) => (
      <li key={label}>
        {badge}
        <span>{label}</span>
      </li>
    ))}
  </ul>
);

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
    <>
      <p>
        ponacct では、勘定科目をすべてバッジで表します。<strong>色</strong>で5要素の分類、<strong>形</strong>で財務諸表、<strong>塗り</strong>で増減を表します。この3つを覚えれば、仕訳も帳票も同じルールで読めます。
      </p>

      <h2 id="color">色：5要素の分類</h2>
      <p>資産・負債・純資産・収益・費用の5色です。どの科目がどの分類かを、名前を読む前に色で見分けられます。</p>
      <Figure>
        <Row items={CATEGORIES.map((c) => [<Badge name={EXAMPLE[c.key]} category={c.key} />, c.label] as const)} />
      </Figure>

      <h2 id="shape">形：貸借対照表か損益計算書か</h2>
      <p>貸借対照表（B/S）に載る資産・負債・純資産は四角、損益計算書（P/L）に載る収益・費用は丸です。</p>
      <Figure>
        <Row
          items={[
            [<Badge name="現金" category="asset" />, 'B/S・四角'],
            [<Badge name="売上" category="revenue" />, 'P/L・丸'],
          ]}
        />
      </Figure>

      <h2 id="fill">塗り：増加か減少か</h2>
      <p>
        科目が増える側（ホームポジション）に置かれると塗りつぶし、反対側に置かれると枠だけになります。資産は借方で増えるので、借方に置けば塗り、貸方に置けば枠だけです。負債はその逆です。
      </p>
      <Figure>
        <Row
          items={[
            [<Badge name="現金" category="asset" side="debit" />, '借方：資産の増加'],
            [<Badge name="現金" category="asset" side="credit" />, '貸方：資産の減少'],
            [<Badge name="買掛金" category="liability" side="debit" />, '借方：負債の減少'],
            [<Badge name="買掛金" category="liability" side="credit" />, '貸方：負債の増加'],
          ]}
        />
      </Figure>
      <ul className="guide-points">
        <li>
          帳票でも同じルールです。残高がマイナス（増える側と逆）になった科目は枠だけで表示されるので、現金のマイナスのような「ありえない残高」にすぐ気づけます。
        </li>
        <li>
          点線のバッジ（<span className="badge badge--plug">諸口</span> <span className="badge badge--plug">当期純利益</span>）は勘定科目ではなく、帳票の上での区分や差額を表します。
        </li>
      </ul>

      <h2 id="entries">仕訳で見る</h2>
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
        色はヘッダーの「表示」で変えられます（色覚配慮・グレースケール・自分で選ぶ5色など）。アプリの画面とこのガイドは同じ設定を使うので、どちらで変えてももう一方に反映されます（<a href="#guide/display">表示と配色</a>）。
      </p>
    </>
  );
}
