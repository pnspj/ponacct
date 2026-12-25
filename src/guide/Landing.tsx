import { useMemo } from 'react';
import { buildBook } from '../domain/samples';
import { TrialBalancePage } from '../ui/reports/TrialBalancePage';
import { COLORFUL_CLOSING, FIRST_STEPS, HERO, PICKING } from './examples';
import { GROUPS, pageHref } from './pages';
import { Entries, Figure, GuideFooter, noop, PickingFigure, SampleLinks } from './parts';

/** The guide's front page: what ponacct is, a quick start with the samples, and the way into the pages. */
export function Landing() {
  const firstSteps = useMemo(() => buildBook(FIRST_STEPS), []);
  return (
    <main className="guide-landing">
      <section className="guide-hero">
        <h1>色と形で仕訳がわかる</h1>
        <p className="guide-hero-lead">
          カラフル簿記 ponacct は、勘定科目の分類と増減をバッジで見分ける
          <br className="guide-hero-break" />
          簿記の学習アプリです。
        </p>
        <Figure>
          <Entries spec={HERO} />
        </Figure>
        <div className="guide-hero-actions">
          <a className="icon-btn primary guide-cta" href="./">アプリを開く</a>
          <a className="icon-btn guide-cta" href="#guide/badges">ガイドを読む</a>
          <a className="guide-cta-link" href="#start" onClick={(e) => {
            e.preventDefault();
            document.getElementById('start')?.scrollIntoView({ behavior: 'smooth' });
          }}>
            サンプルで試す ↓
          </a>
        </div>
        <p className="guide-hero-note">登録・インストール不要。データはこのブラウザーの中だけに保存されます。</p>
      </section>

      <section className="guide-band">
        <h2>ponacct でできること</h2>
        <div className="guide-features">
          <article>
            <div className="guide-feature-text">
              <h3>バッジで分類と増減がわかる</h3>
              <p>色で5要素、形で貸借対照表か損益計算書か、塗りで増加／減少。仕訳も帳票もすべて同じルールです。仕訳入力で勘定科目を選ぶときからバッジで表示されるので、役割を考えながら仕訳を入力できます。</p>
              <a href={pageHref('badges')}>バッジの読み方 →</a>
            </div>
            <PickingFigure
              spec={PICKING}
              pick={1}
              categories={['asset', 'liability']}
              caption="借方の科目を選ぶところ。リストの科目は借方に置いたときの見え方（資産は増加、負債は減少）"
            />
          </article>
          <article>
            <div className="guide-feature-text">
              <h3>仕訳と帳票の関係が見える</h3>
              <p>入力するのは仕訳だけ。結果はすぐに帳票に反映されます。</p>
              <ul>
                <li>5要素バランス</li>
                <li>総勘定元帳</li>
                <li>合計残高試算表</li>
                <li>損益計算書</li>
                <li>貸借対照表</li>
              </ul>
              <p>どの帳票も仕訳と並べて表示できるので、仕訳との関係がひと目でわかります。</p>
              <a href={pageHref('reports')}>帳票への反映 →</a>
            </div>
            <div className="guide-figure-stack">
              <Figure caption="仕訳3件">
                <Entries spec={FIRST_STEPS} />
              </Figure>
              <Figure caption="上の仕訳から作られた合計残高試算表">
                <TrialBalancePage book={firstSteps} onAccount={noop} />
              </Figure>
            </div>
          </article>
          <article>
            <div className="guide-feature-text">
              <h3>試験をカラフルに再現できる</h3>
              <p>簿記検定試験の過去問や模擬試験の問題を入力して、理解を深めることができます。複合仕訳は答案用紙と同じ、借方・貸方4行ずつ入力できます。決算整理モードでは試験と同じ前T/Bを入力してから、決算整理仕訳を考えて入力することで、精算表や財務諸表にどう反映されるかを見られます。</p>
              <a href={pageHref('exam-3-flow')}>第3問：決算整理の流れ →</a>
            </div>
            <Figure mode="closing" caption="決算整理仕訳：現金過不足の整理と法人税等の計上">
              <Entries spec={COLORFUL_CLOSING} />
            </Figure>
          </article>
        </div>
      </section>

      <section className="guide-band">
        <h2>ponacct のコンセプト</h2>
        <p>
          ponacct は、簿記を教える教材ではありません。テキストや問題集・模擬試験と並べて開いておき、読んだ仕訳や解いた答えを書き込んでいく<strong>ノート</strong>として使うことを考えて作っています。
        </p>
        <p>
          紙のノートと違うのは、書いた仕訳がすぐに5要素バランスや帳票にまとまること、科目の分類と増減が色と形で見えること、そして借方と貸方が合わない仕訳は書けないことです。答えが正しいかどうかは判定しませんが、「この取引で何が動いたか」をその場で確かめられます。
        </p>
        <p>
          試験では計算の正しさも求められますが、簿記の学習で本質的に重要なのは、<strong>勘定科目の役割と帳票との関連</strong>を理解することです。集計や計算は ponacct が引き受けます。「勘定科目を選んで仕訳を入力すると帳票が動く」という体験を通して、簿記のエッセンスを身につけられるよう工夫しています。
        </p>
        <p>
          「ノートとして使う」では、例題を書き写して帳票で確かめる、問題集の答え合わせに使う、間違えた問題に名前を付けて取っておく、といった使い方を紹介しています。
        </p>
        <a href={pageHref('notebook')}>ノートとして使う →</a>
      </section>

      <section className="guide-band" id="start">
        <h2>ponacct のはじめ方</h2>
        <p>
          まずはサンプルのデータを読み込んで、画面をいろいろ触ってみてください。
        </p>
        <SampleLinks />
        <p className="guide-note">今のデータがあるときは、置き換える前に確認が出ます。</p>
        <p>
          何も入っていない状態から始めるときは、そのまま<a href="./">アプリを開いて</a>、最初の仕訳を自由に入力してください。
        </p>
      </section>

      <section className="guide-band">
        <h2>ガイドの目次</h2>
        <div className="guide-index">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h3>{g.title}</h3>
              <ul>
                {g.pages.map((p) => (
                  <li key={p.id}>
                    <a href={pageHref(p.id)}>{p.title}</a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <GuideFooter />
    </main>
  );
}
