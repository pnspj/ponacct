import { CATEGORY, SIDE_LABEL, STATEMENT_LABEL, effect, type CategoryKey, type Side } from '../domain/categories';
import { isCashOverShort } from '../domain/types';

interface BadgeProps {
  name: string;
  category: CategoryKey;
  /** The account's id, when the badge stands for an account; 現金過不足 is drawn differently. */
  id?: string;
  /** Where the account is placed. Omitted = the normal (home-side) look. */
  side?: Side;
  showSign?: boolean;
  /** Appended to the tooltip, e.g. what clicking does. */
  hint?: string;
}

export const SUSPENSE_HINT = '仮勘定：借方・貸方どちらの残高もありえます。決算で適切な科目に振り替えます';

/** An account rendered with its category's color, its statement's shape and, off its home side, inverted. */
export function Badge({ name, category, id, side, showSign = false, hint }: BadgeProps) {
  if (id !== undefined && isCashOverShort(id)) {
    // A suspense account belongs to no element: dashed and colorless on either side, like 当期純利益.
    const base = `${name}：${SUSPENSE_HINT}`;
    return (
      <span className="badge badge--plug" title={hint ? `${base}（${hint}）` : base}>
        {name}
      </span>
    );
  }
  const cat = CATEGORY[category];
  const inverted = side !== undefined && effect(category, side) < 0;
  const kind = `${cat.label}（${STATEMENT_LABEL[cat.statement]}）`;
  const base = side ? `${name}：${kind}が${SIDE_LABEL[side]}に → ${inverted ? '減少' : '増加'}` : `${name}：${kind}`;
  const title = hint ? `${base}（${hint}）` : base;
  return (
    <span className={`badge badge--${category}${inverted ? ' is-inverted' : ''}`} title={title}>
      {name}
      {showSign && side && <span className="sign">{inverted ? '−' : '+'}</span>}
    </span>
  );
}
