import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CATEGORY, type CategoryKey } from '../domain/categories';
import { isComposing } from './keys';

interface Props {
  category: CategoryKey;
  onAdd: (name: string) => void;
  onDone: () => void;
}

/** A one-field form for a new account name: Enter adds, Esc or leaving it empty cancels. */
export function AddAccountInput({ category, onAdd, onDone }: Props) {
  const [name, setName] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Keep keys away from surrounding listbox / dialog handlers.
    e.stopPropagation();
    if (isComposing(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (name.trim()) onAdd(name.trim());
      else onDone();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onDone();
    }
  };

  return (
    <input
      ref={ref}
      type="text"
      className="add-account-input"
      aria-label={`${CATEGORY[category].label}の科目名`}
      placeholder={`新しい${CATEGORY[category].label}の科目名`}
      value={name}
      onChange={(e) => setName(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => !name.trim() && onDone()}
    />
  );
}
