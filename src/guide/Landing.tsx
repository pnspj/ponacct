import { useMemo } from 'react';
import { CATEGORIES, OPPOSITE } from '../domain/categories';
import { buildBook } from '../domain/samples';
import { Badge } from '../ui/Badge';
import { BalancePage } from '../ui/reports/BalancePage';
import { BASIC, HERO } from './examples';
import { GROUPS, pageHref } from './pages';
import { Entries, Figure, GuideFooter, SampleLinks } from './parts';

/** The guide's front page: what ponacct is, a quick start with the samples, and the way into the pages. */
export function Landing() {
  const basic = useMemo(() => buildBook(BASIC), []);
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
        <p className="guide-hero-note">登録・インストール不要。データはこのブラウザの中だけに保存されます。</p>
      </section>

      <section className="guide-band">
        <h2>ponacct でできること</h2>
        <div className="guide-features">
          <article>
            <div className="guide-feature-text">
              <h3>バッジで、分類と増減が見える</h3>
              <p>色で5要素、形で貸借対照表（四角）／損益計算書（丸）、塗りで増加／減少。仕訳も帳票も同じルールで読めます。</p>
              <a href={pageHref('badges')}>バッジの読み方 →</a>
            </div>
            <Figure caption="上の段が増加（塗り）、下の段が減少（枠だけ）">
              <div className="guide-feature-badges">
                {CATEGORIES.map((c) => (
                  <Badge key={c.key} name={c.label} category={c.key} side={c.home} />
                ))}
              </div>
              <div className="guide-feature-badges">
                {CATEGORIES.map((c) => (
                  <Badge key={c.key} name={c.label} category={c.key} side={OPPOSITE[c.home]} />
                ))}
              </div>
            </Figure>
          </article>
          <article>
            <div className="guide-feature-text">
              <h3>仕訳が、すぐ帳票になる</h3>
              <p>入力した仕訳は、その場で5要素バランス・元帳・試算表・損益計算書・貸借対照表に反映されます。</p>
              <a href={pageHref('reports')}>帳票への反映 →</a>
            </div>
            <Figure caption="6件の仕訳の5要素バランス">
              <BalancePage book={basic} />
            </Figure>
          </article>
          <article>
            <div className="guide-feature-text">
              <h3>試験と同じ形で書ける</h3>
              <p>複合仕訳は答案用紙と同じ借方・貸方4行の形。決算整理モードでは、前T/Bから精算表・財務諸表までを作れます。</p>
              <a href={pageHref('exam-3-flow')}>第3問：決算整理の流れ →</a>
            </div>
            <Figure caption="仕訳履歴の複合仕訳">
              <Entries spec={BASIC} pick={[3, 4]} />
            </Figure>
          </article>
        </div>
      </section>

      <section className="guide-band" id="start">
        <h2>はじめ方</h2>
        <p>サンプルのデータを読み込んだ状態で、アプリを開きます。今のデータがあるときは、置き換える前に確認が出ます。</p>
        <SampleLinks />
        <p>
          何も入っていない状態から始めるときは、そのまま<a href="./">アプリを開いて</a>、最初の仕訳を入力してください（<a href={pageHref('entry')}>仕訳を入力する</a>）。
        </p>
      </section>

      <section className="guide-band">
        <h2>ノートとして使う</h2>
        <p>
          ponacct は教材ではなく、テキストや問題集・模擬試験と並べて使うノートです。例題を書き写して帳票で確かめる、問題集の答え合わせに使う、間違えた問題に名前を付けて取っておく、といった使い方を紹介しています。
        </p>
        <a href={pageHref('notebook')}>ノートとして使う →</a>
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
