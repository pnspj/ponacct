import { BASIC } from '../examples';
import { Entries, FormFigure } from '../parts';

/** Compound entries, entered in the exam's answer layout. */
export function Compound() {
  return (
    <>
      <p>
        借方か貸方に科目が2つ以上ある仕訳（複合仕訳）は、入力欄の「複合仕訳」にチェックを入れて入力します。
      </p>

      <h2 id="layout">試験の答案と同じ形</h2>
      <p>
        「複合仕訳」にすると、借方・貸方それぞれ4行の表になります。簿記の試験の答案用紙と同じ形なので、問題を解く感覚のまま入力できます。
      </p>
      <ul className="guide-points">
        <li>借方合計と貸方合計が一致すると「✓ 借方合計 ＝ 貸方合計」と表示され、追加できます。</li>
        <li>一致しないあいだは差額が表示されます。金額の見直しの手がかりになります。</li>
        <li>使わない行は空けたままで構いません。</li>
      </ul>
      <FormFigure spec={BASIC} pick={4} compound caption="源泉所得税を差し引いて給料を支払う仕訳。貸方が2行になります" />

      <h2 id="history">仕訳履歴での見え方</h2>
      <p>
        仕訳履歴では、複合仕訳は左に線のついた伝票の形で表示され、単一仕訳とひと目で見分けられます。下の例は、売上の一部を現金で受け取った仕訳と、源泉所得税を差し引いて給料を支払った仕訳です。
      </p>
      <Entries spec={BASIC} pick={[3, 4]} />
      <p>
        元帳では、相手科目が複数ある記入は相手科目が「諸口」と表示されます（<a href="#guide/reports">帳票への反映</a>）。
      </p>
    </>
  );
}
