import { CATEGORY, SIDE_LABEL, STATEMENT_LABEL, effect, type CategoryKey, type Side } from '../domain/categories';

interface BadgeProps {
  name: string;
  category: CategoryKey;
  /** Where the account is placed. Omitted = the normal (home-side) look. */
  side?: Side;
  showSign?: boolean;
  /** Appended to the tooltip, e.g. what clicking does. */
  hint?: string;
}

/** An account rendered with its category's color, its statement's shape and, off its home side, inverted. */
export function Badge({ name, category, side, showSign = false, hint }: BadgeProps) {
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
