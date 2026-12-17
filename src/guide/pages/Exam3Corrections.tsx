import { CORRECTION } from '../examples';
import { Entries } from '../parts';

/** Unrecorded transactions and corrections among the year-end items. */
export function Exam3Corrections() {
  return (
    <>
      <p>
        第3問の決算整理事項には、決算整理そのもののほかに、期中の記帳もれ（未処理事項）や誤った記帳の訂正が含まれることがあります。どちらも、決算整理仕訳と同じように左側で仕訳として入力します。
      </p>

      <h2 id="unrecorded">未処理事項</h2>
      <p>
        「売掛金 30,000 が普通預金に振り込まれていたが、未記帳だった」のような記帳もれは、本来するはずだった仕訳をそのまま入力します。精算表では修正記入欄に入るので、ほかの決算整理と同じように答案と照らし合わせられます。
      </p>

      <h2 id="correction">訂正仕訳</h2>
      <p>
        誤った仕訳を見つけたとき、アプリとしては仕訳履歴の「編集」で直せますが、訂正仕訳の練習では、誤った仕訳を残したまま訂正の仕訳を追加します。①誤りを取り消して正しい仕訳を入れ直す方法と、②差額だけを直す方法のどちらでも、各科目の残高は同じになります。元帳で確かめてみてください。
      </p>
      <Entries spec={CORRECTION} />
    </>
  );
}
