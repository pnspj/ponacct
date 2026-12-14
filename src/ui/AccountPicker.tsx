import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { CATEGORIES, STATEMENT_LABEL, type CategoryKey, type Side } from '../domain/categories';
import { accountsIn } from '../domain/ledger';
import type { Account, AccountId } from '../domain/types';
import { AddAccountInput } from './AddAccountInput';
import { Badge } from './Badge';

interface Props {
  accounts: readonly Account[];
  value: AccountId | null;
  onChange: (id: AccountId) => void;
  /** Accessible name of the control, e.g. 借方科目. */
  label: string;
  /** Where the chosen account will be placed; badges are drawn as they would land there. */
  side?: Side;
  /** When given, each category gets a ＋ button that adds an account by name and selects it. */
  onAdd?: (category: CategoryKey, name: string) => AccountId;
  /** Accounts to draw faded, with the returned text as a tooltip (e.g. 仕訳なし). */
  dimmed?: (account: Account) => string | null;
  /** Offer only these categories (default: all five). */
  categories?: readonly CategoryKey[];
}

type Direction = 'left' | 'right' | 'up' | 'down';

/** Keyboard-reachable items: accounts, plus each category's ＋. */
type ItemKey = AccountId | `add:${CategoryKey}`;
const addKey = (c: CategoryKey): ItemKey => `add:${c}`;
const addCategory = (k: ItemKey): CategoryKey | null => (k.startsWith('add:') ? (k.slice(4) as CategoryKey) : null);

/**
 * A select replacement whose trigger and options are badges. Options flow in rows per category
 * (collapsible), arrow keys move in two dimensions, and the popup spans the nearest `.picker-host`.
 */
export function AccountPicker({ accounts, value, onChange, label, side, onAdd, dimmed, categories }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<ItemKey | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<CategoryKey>>(new Set());
  const [adding, setAdding] = useState<CategoryKey | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef(new Map<ItemKey, HTMLElement>());
  const baseId = useId();
  const optionId = (key: ItemKey) => `${baseId}-${key}`;
  const itemRef = (key: ItemKey) => (el: HTMLElement | null) => {
    if (el) optionRefs.current.set(key, el);
    else optionRefs.current.delete(key);
  };

  const selected = accounts.find((a) => a.id === value) ?? null;
  const groups = CATEGORIES.filter((c) => !categories || categories.includes(c.key)).map((c) => ({
    category: c,
    rows: accountsIn(accounts, c.key),
  }));
  const visible: ItemKey[] = groups.flatMap((g) =>
    collapsed.has(g.category.key) ? [] : [...g.rows.map((a) => a.id), ...(onAdd ? [addKey(g.category.key)] : [])],
  );

  const show = () => {
    setActive(selected && !collapsed.has(selected.category) ? selected.id : (visible[0] ?? null));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    setAdding(null);
    if (refocus) triggerRef.current?.focus();
  };
  const choose = (id: AccountId) => {
    onChange(id);
    close(true);
  };
  const activate = (key: ItemKey) => {
    const category = addCategory(key);
    if (category) setAdding(category);
    else choose(key as AccountId);
  };

  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (active) optionRefs.current.get(active)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  /** Left/right walk the flat order; up/down jump to the nearest option on the previous/next visual row. */
  const neighbor = (dir: Direction): ItemKey | null => {
    const i = active ? visible.indexOf(active) : -1;
    if (i < 0) return visible[0] ?? null;
    if (dir === 'left') return visible[i - 1] ?? null;
    if (dir === 'right') return visible[i + 1] ?? null;
    const rectOf = (key: ItemKey) => optionRefs.current.get(key)?.getBoundingClientRect();
    const cur = rectOf(visible[i]!);
    if (!cur) return null;
    const cx = cur.left + cur.width / 2;
    // Rows are matched by vertical centre: the ＋ is shorter than a badge, so its top edge
    // sits lower than its neighbours' and would otherwise count as a row of its own.
    const cy = cur.top + cur.height / 2;
    const rows = visible.flatMap((key) => {
      const r = rectOf(key);
      if (!r) return [];
      const y = r.top + r.height / 2;
      const ahead = dir === 'up' ? y < cy - cur.height / 2 : y > cy + cur.height / 2;
      return ahead ? [{ id: key, y, dx: Math.abs(r.left + r.width / 2 - cx) }] : [];
    });
    if (rows.length === 0) return null;
    const rowY = dir === 'up' ? Math.max(...rows.map((r) => r.y)) : Math.min(...rows.map((r) => r.y));
    const row = rows.filter((r) => Math.abs(r.y - rowY) < cur.height / 2).sort((a, b) => a.dx - b.dx);
    return row[0]?.id ?? null;
  };

  const onTriggerKey = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show();
    }
  };

  const onListKey = (e: KeyboardEvent) => {
    const fromList = e.target === listRef.current;
    const moves: Record<string, Direction> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    const dir = moves[e.key];
    if (dir) {
      e.preventDefault();
      const next = neighbor(dir);
      if (next) setActive(next);
      if (!fromList) listRef.current?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive((e.key === 'Home' ? visible[0] : visible.at(-1)) ?? null);
    } else if ((e.key === 'Enter' || e.key === ' ') && fromList) {
      e.preventDefault();
      if (active) activate(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    }
  };

  const toggle = (key: CategoryKey) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <div
      ref={rootRef}
      className="picker"
      onBlur={(e) => open && !rootRef.current?.contains(e.relatedTarget as Node | null) && close(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        className="picker-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close(true) : show())}
        onKeyDown={onTriggerKey}
      >
        {selected ? (
          <Badge name={selected.name} category={selected.category} id={selected.id} {...(side ? { side } : {})} />
        ) : (
          <span className="picker-placeholder">選択</span>
        )}
        <span className="picker-caret" aria-hidden>▾</span>
      </button>

      {open && (
        <div
          ref={listRef}
          className="picker-pop"
          role="listbox"
          tabIndex={0}
          aria-label={label}
          aria-activedescendant={active ? optionId(active) : undefined}
          onKeyDown={onListKey}
        >
          {groups.map(({ category: c, rows }) => {
            const isOpen = !collapsed.has(c.key);
            return (
              <div key={c.key} className={`picker-group cat-${c.key}`} role="group" aria-label={c.label}>
                <div className="picker-group-head">
                  <button type="button" className="picker-toggle" aria-expanded={isOpen} onClick={() => toggle(c.key)}>
                    <span className="picker-chevron" aria-hidden>{isOpen ? '▾' : '▸'}</span>
                    {`${c.label}（${STATEMENT_LABEL[c.statement]}）`}
                    <small>{rows.length}</small>
                  </button>
                </div>
                {isOpen && (
                  <div className="picker-options">
                    {rows.map((a) => {
                      const dim = dimmed?.(a) ?? null;
                      return (
                        <div
                          key={a.id}
                          id={optionId(a.id)}
                          ref={itemRef(a.id)}
                          role="option"
                          aria-selected={a.id === value}
                          className={`picker-option is-${c.statement.toLowerCase()}${a.id === active ? ' is-active' : ''}${a.id === value ? ' is-selected' : ''}${dim ? ' is-dim' : ''}`}
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => choose(a.id)}
                        >
                          <Badge name={a.name} category={a.category} id={a.id} {...(side ? { side } : {})} {...(dim ? { hint: dim } : {})} />
                        </div>
                      );
                    })}
                    {/* ＋ sits after the last account: the new one lands right here. */}
                    {onAdd &&
                      (adding === c.key ? (
                        <AddAccountInput
                          category={c.key}
                          onAdd={(name) => choose(onAdd(c.key, name))}
                          onDone={() => {
                            setAdding(null);
                            listRef.current?.focus();
                          }}
                        />
                      ) : (
                        <div
                          id={optionId(addKey(c.key))}
                          ref={itemRef(addKey(c.key))}
                          role="option"
                          aria-selected={false}
                          aria-label={`${c.label}の科目を追加`}
                          title={`${c.label}の科目を追加`}
                          className={`picker-add is-${c.statement.toLowerCase()}${active === addKey(c.key) ? ' is-active' : ''}`}
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setActive(addKey(c.key));
                            setAdding(c.key);
                          }}
                        >
                          ＋
                        </div>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
