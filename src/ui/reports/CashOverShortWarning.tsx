import { useMemo } from 'react';
import { cashOverShortLeft } from '../../domain/reports';
import type { Book } from '../../domain/types';
import { yen } from '../format';

/** Shown at the top of the pages after the adjustments while 現金過不足 still holds a balance. */
export function CashOverShortWarning({ book }: { book: Book }) {
  const left = useMemo(() => cashOverShortLeft(book), [book]);
  if (left === 0) return null;
  return (
    <p className="report-warning" role="status">
      現金過不足が残っています（{left > 0 ? '借方' : '貸方'} {yen(Math.abs(left))}）。適切な勘定科目に振り替えてください。
    </p>
  );
}
