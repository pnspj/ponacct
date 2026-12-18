import { useMemo } from 'react';
import { trialBalance } from '../../domain/reports';
import type { AccountId, Book } from '../../domain/types';
import { yen } from '../format';
import { AccountLink } from './AccountLink';

interface Props {
  book: Book;
  onAccount: (id: AccountId) => void;
}

const cell = (n: number) => (n === 0 ? '' : yen(n));

export function TrialBalancePage({ book, onAccount }: Props) {
  const t = useMemo(() => trialBalance(book), [book]);
  if (t.rows.length === 0) return <p className="empty">まだ仕訳がありません</p>;
  const ok = t.debitTotal === t.creditTotal && t.debitBalance === t.creditBalance;

  return (
    <>
      <div className="report-scroll">
        <table className="report-table trial-table">
          <thead>
            <tr>
              <th className="num">借方残高</th>
              <th className="num">借方合計</th>
              <th className="center">勘定科目</th>
              <th className="num">貸方合計</th>
              <th className="num">貸方残高</th>
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={r.account.id}>
                <td className="num strong">{cell(r.debitBalance)}</td>
                <td className="num">{cell(r.debitTotal)}</td>
                <td className="center">
                  <AccountLink
                    name={r.account.name}
                    category={r.account.category}
                    id={r.account.id}
                    {...(r.balanceSide ? { side: r.balanceSide } : {})}
                    hint="クリックで元帳へ"
                    onOpen={() => onAccount(r.account.id)}
                  />
                </td>
                <td className="num">{cell(r.creditTotal)}</td>
                <td className="num strong">{cell(r.creditBalance)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="num">{yen(t.debitBalance)}</td>
              <td className="num">{yen(t.debitTotal)}</td>
              <td className="center">合計</td>
              <td className="num">{yen(t.creditTotal)}</td>
              <td className="num">{yen(t.creditBalance)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={`balance-check ${ok ? 'ok' : 'ng'}`}>
        {ok ? '✓ 借方と貸方の合計・残高がそれぞれ一致（転記に誤りなし）' : '✗ 貸借不一致'}
      </p>
      <p className="report-note">
        合計は元帳の借方・貸方の合計、残高はその差額です。バッジは残高のある側に置いたときの表示で、枠だけの表示はホームポジションと逆側に残高があることを示します。クリックで元帳に移ります。
      </p>
    </>
  );
}
