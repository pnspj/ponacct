import { useState, type KeyboardEvent } from 'react';
import { TITLE_MAX, UNTITLED } from '../domain/types';
import { isComposing } from './keys';

interface Props {
  /** The current book's name; empty is untitled. */
  title: string;
  onChange: (title: string) => void;
}

/**
 * The current data's name in the header: plain text that turns into a field on click.
 * Enter or leaving the field commits, Esc cancels (both left to the IME while it composes).
 */
export function TitleInput({ title, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    if (draft.trim() !== title) onChange(draft);
    setDraft(null);
  };

  const onKey = (e: KeyboardEvent) => {
    if (isComposing(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(null);
    }
  };

  if (draft !== null) {
    return (
      <input
        type="text"
        className="data-title data-title--editing"
        aria-label="データの名前"
        placeholder={UNTITLED}
        maxLength={TITLE_MAX}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={onKey}
        onFocus={(e) => e.currentTarget.select()}
      />
    );
  }
  return (
    <button
      type="button"
      className={`data-title${title ? '' : ' is-untitled'}`}
      title={`${title || UNTITLED}（クリックで名前を変更。セーブデータのメモになります）`}
      aria-label={`データの名前：${title || UNTITLED}（クリックで変更）`}
      onClick={() => setDraft(title)}
    >
      {title || UNTITLED}
    </button>
  );
}
