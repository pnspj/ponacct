// The single source of the five-element rules. Posting signs, badge inversion,
// statement grouping and diagram layout all derive from this table.

export const SIDES = ['debit', 'credit'] as const;
export type Side = (typeof SIDES)[number];

export const SIDE_LABEL: Record<Side, string> = { debit: '借方', credit: '貸方' };
export const OPPOSITE: Record<Side, Side> = { debit: 'credit', credit: 'debit' };

export type Statement = 'BS' | 'PL';
export const STATEMENT_LABEL: Record<Statement, string> = { BS: 'B/S', PL: 'P/L' };

export const CATEGORY_KEYS = ['asset', 'liability', 'equity', 'revenue', 'expense'] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export interface Category {
  readonly key: CategoryKey;
  readonly label: string;
  readonly statement: Statement;
  /** The side on which the category increases. */
  readonly home: Side;
}

export const CATEGORY: Record<CategoryKey, Category> = {
  asset: { key: 'asset', label: '資産', statement: 'BS', home: 'debit' },
  liability: { key: 'liability', label: '負債', statement: 'BS', home: 'credit' },
  equity: { key: 'equity', label: '純資産', statement: 'BS', home: 'credit' },
  revenue: { key: 'revenue', label: '収益', statement: 'PL', home: 'credit' },
  expense: { key: 'expense', label: '費用', statement: 'PL', home: 'debit' },
};

/** Fixed display order: asset → liability → equity → revenue → expense. */
export const CATEGORIES: readonly Category[] = CATEGORY_KEYS.map((k) => CATEGORY[k]);

export const isCategoryKey = (v: unknown): v is CategoryKey =>
  typeof v === 'string' && (CATEGORY_KEYS as readonly string[]).includes(v);

/** Box-diagram layout: B/S blocks on top, P/L blocks underneath, per side. */
export const BOX_COLUMNS: Record<Side, readonly CategoryKey[]> = {
  debit: ['asset', 'expense'],
  credit: ['liability', 'equity', 'revenue'],
};

export const SIDE_OF_CATEGORY = Object.fromEntries(
  SIDES.flatMap((side) => BOX_COLUMNS[side].map((c) => [c, side] as const)),
) as Record<CategoryKey, Side>;

/** +1 when posting on the category's home side (increase), -1 otherwise (decrease). */
export const effect = (category: CategoryKey, side: Side): 1 | -1 =>
  CATEGORY[category].home === side ? 1 : -1;
