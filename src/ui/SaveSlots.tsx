import { useState, type KeyboardEvent } from 'react';
import type { Slot, Slots } from '../domain/storage';
import { MODE_LABEL, TITLE_MAX, UNTITLED, type Book, type Mode } from '../domain/types';
import { isComposing } from './keys';
import { replaceWarning } from './mode';

interface Props {
  /** The current mode: a save records it, and loading a slot of the other mode switches there. */
  mode: Mode;
  /** The current mode's working book. */
  book: Book;
  slots: Slots;
  onSlots: (slots: Slots) => void;
  onLoad: (mode: Mode, book: Book) => void;
  /** Rename the current book: the memo typed when saving is its name. */
  onTitle: (title: string) => void;
  /** Report the outcome in the dialog's message line. */
  onMessage: (message: string) => void;
}

const when = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const memoOf = (slot: Slot) => slot.book.title || UNTITLED;
const title = (no: number, slot: Slot) => `No.${no}〔${MODE_LABEL[slot.mode]}〕「${memoOf(slot)}」（${when(slot.savedAt)} セーブ）`;

/** Five save slots: put the working book aside under a memo and bring it back later. */
export function SaveSlots({ mode, book, slots, onSlots, onLoad, onTitle, onMessage }: Props) {
  // The slot whose memo is being typed before saving.
  const [editing, setEditing] = useState<{ index: number; memo: string } | null>(null);

  const put = (index: number, slot: Slot | null) => onSlots(slots.map((s, i) => (i === index ? slot : s)));

  const save = () => {
    if (!editing) return;
    const { index, memo } = editing;
    const old = slots[index];
    if (old && !window.confirm(`${title(index + 1, old)}を、現在のデータで上書きします。元のセーブデータは失われます。よろしいですか？`)) return;
    // The memo and the current name are one: saving under a new memo renames the current book too.
    const named = { ...book, title: memo.trim() };
    put(index, { mode, savedAt: new Date().toISOString(), book: named });
    if (named.title !== book.title) onTitle(named.title);
    setEditing(null);
    onMessage(`No.${index + 1} に${MODE_LABEL[mode]}モードの現在のデータ（仕訳${book.journals.length}件）をセーブしました`);
  };

  const load = (index: number, slot: Slot) => {
    const message = `${title(index + 1, slot)}をロードします。セーブしていない分は失われます。\n${replaceWarning(slot.mode, mode)}`;
    if (!window.confirm(message)) return;
    onLoad(slot.mode, slot.book);
    onMessage(`No.${index + 1}「${memoOf(slot)}」をロードしました`);
  };

  const remove = (index: number, slot: Slot) => {
    if (!window.confirm(`${title(index + 1, slot)}を削除します。よろしいですか？`)) return;
    put(index, null);
    onMessage(`No.${index + 1} のセーブデータを削除しました`);
  };

  const onMemoKey = (e: KeyboardEvent) => {
    if (isComposing(e)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    } else if (e.key === 'Escape') {
      // Cancel the memo, not the whole dialog.
      e.preventDefault();
      setEditing(null);
    }
  };

  return (
    <table className="slots">
      <thead>
        <tr>
          <th className="no">No.</th>
          <th>メモ</th>
          <th>セーブ日時</th>
          <th className="num">仕訳</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {slots.map((slot, i) =>
          editing?.index === i ? (
            <tr key={i} className="is-editing">
              <td className="no">{i + 1}</td>
              <td colSpan={3}>
                <input
                  type="text"
                  aria-label={`No.${i + 1} のメモ`}
                  placeholder={`${UNTITLED}（例：過去問1回目 第1問）`}
                  maxLength={TITLE_MAX}
                  autoFocus
                  value={editing.memo}
                  onChange={(e) => setEditing({ index: i, memo: e.target.value })}
                  onKeyDown={onMemoKey}
                />
              </td>
              <td className="ops">
                <button type="button" className="primary" onClick={save}>セーブ</button>
                <button type="button" className="icon-btn" onClick={() => setEditing(null)}>取消</button>
              </td>
            </tr>
          ) : (
            <tr key={i} className={slot ? undefined : 'is-empty'}>
              <td className="no">{i + 1}</td>
              <td className="memo" title={slot?.book.title}>
                {slot && <span className={`mode-tag mode-tag--${slot.mode}`}>{MODE_LABEL[slot.mode]}</span>}
                {slot ? memoOf(slot) : '（空き）'}
              </td>
              <td className="when">{slot && when(slot.savedAt)}</td>
              <td className="num">{slot && `${slot.book.journals.length}件`}</td>
              <td className="ops">
                <button type="button" className="icon-btn" onClick={() => setEditing({ index: i, memo: book.title })}>セーブ</button>
                {slot && (
                  <>
                    <button type="button" className="icon-btn" onClick={() => load(i, slot)}>ロード</button>
                    <button type="button" className="icon-btn danger" onClick={() => remove(i, slot)}>削除</button>
                  </>
                )}
              </td>
            </tr>
          ),
        )}
      </tbody>
    </table>
  );
}
