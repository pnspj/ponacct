import type { ReactNode } from 'react';

interface Props {
  label: string;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
  /** The leading control, usually a select that jumps directly. */
  children: ReactNode;
  className?: string;
}

/** [ select ▾][＜][＞] — steps through an ordered list; a null handler disables that end. */
export function Pager({ label, onPrev, onNext, children, className = '' }: Props) {
  return (
    <div className={`pager ${className}`} role="group" aria-label={label}>
      {children}
      <button type="button" className="icon-btn pager-step" aria-label="前へ" disabled={!onPrev} onClick={onPrev ?? undefined}>＜</button>
      <button type="button" className="icon-btn pager-step" aria-label="次へ" disabled={!onNext} onClick={onNext ?? undefined}>＞</button>
    </div>
  );
}
