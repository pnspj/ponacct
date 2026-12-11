import { useRef, useState, type ChangeEvent } from 'react';
import { presetBook } from '../domain/book';
import { SAMPLES } from '../domain/samples';
import { exportFile, importFile, type Slots } from '../domain/storage';
import type { Book } from '../domain/types';
import { SaveSlots } from './SaveSlots';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  book: Book;
  onLoad: (book: Book) => void;
  slots: Slots;
  onSlots: (slots: Slots) => void;
}

const REPLACE_WARNING = '現在の仕訳・勘定科目・開始残高はすべて置き換わります。よろしいですか？';
const REPLACE_ALL_WARNING = '現在の仕訳・勘定科目・開始残高と、セーブデータ（5枠）はすべて置き換わります。よろしいですか？';

/** Each section shows the outcome of its own buttons right below them. */
type Section = 'slots' | 'file' | 'start';

const stamp = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

/** Header menu for whole-book operations: save slots, export, import, samples and reset. */
export function DataMenu({ book, onLoad, slots, onSlots }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ section: Section; text: string } | null>(null);
  const say = (section: Section) => (text: string) => setMessage({ section, text });
  const messageFor = (section: Section) =>
    message?.section === section && <p className="data-message" role="status">{message.text}</p>;

  const open = () => {
    setMessage(null);
    dialogRef.current?.showModal();
  };

  const load = (section: Section, next: Book, done: string, warning = REPLACE_WARNING) => {
    if (!window.confirm(warning)) return false;
    onLoad(next);
    say(section)(done);
    return true;
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportFile(book, slots)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `ponacct-${stamp(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const saved = slots.filter(Boolean).length;
    say('file')(`仕訳${book.journals.length}件・勘定科目${book.accounts.length}件${saved ? `とセーブデータ${saved}件` : ''}をエクスポートしました`);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const next = importFile(await file.text());
    if (!next) {
      say('file')(`${file.name} は ponacct のデータとして読み込めませんでした`);
      return;
    }
    // A file from before save slots replaces only the working book.
    const withSlots = next.slots !== null;
    const done = `${file.name} から仕訳${next.book.journals.length}件・勘定科目${next.book.accounts.length}件${
      withSlots ? `とセーブデータ${next.slots!.filter(Boolean).length}件` : ''
    }をインポートしました`;
    if (load('file', next.book, done, withSlots ? REPLACE_ALL_WARNING : REPLACE_WARNING) && next.slots) onSlots(next.slots);
  };

  return (
    <>
      <button type="button" className="icon-btn header-btn" onClick={open}>データ</button>
      <dialog
        ref={dialogRef}
        className="data-dialog"
        {...backdrop}
      >
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={() => dialogRef.current?.close()}>
          ×
        </button>
        <h2>データ</h2>
        <p className="data-note">現在のデータ ＝ 現在画面に出ている勘定科目・仕訳・開始残高</p>

        <h3 className="data-heading">セーブデータ</h3>
        <p className="data-note">現在のデータをこのブラウザの中に5つまで保存できます。</p>
        <SaveSlots book={book} slots={slots} onSlots={onSlots} onLoad={onLoad} onMessage={say('slots')} />
        {messageFor('slots')}

        <h3 className="data-heading">ファイル</h3>
        <p className="data-note">現在のデータとセーブデータを、まとめて1つの JSON ファイルとして扱います。</p>
        <ul className="data-actions">
          <li>
            <button type="button" className="icon-btn" onClick={download}>エクスポート</button>
            <span>ファイルをダウンロードします。</span>
          </li>
          <li>
            <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()}>インポート</button>
            <span>ファイルをアップロードして、現在のデータとセーブデータを置き換えます。</span>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} />
          </li>
        </ul>
        {messageFor('file')}

        <h3 className="data-heading">新しく始める</h3>
        <p className="data-note">現在のデータを置き換えます。セーブデータは残ります。</p>
        <ul className="data-actions">
          {SAMPLES.map((s) => (
            <li key={s.key}>
              <button type="button" className="icon-btn" onClick={() => load('start', s.book(), `サンプル「${s.label}」を読み込みました`)}>
                サンプル：{s.label}
              </button>
              <span>{s.description}</span>
            </li>
          ))}
          <li>
            <button type="button" className="icon-btn danger" onClick={() => load('start', presetBook(), '初期状態に戻しました')}>
              初期状態に戻す
            </button>
            <span>勘定科目をプリセットの25科目に、仕訳・開始残高を0件の状態に戻します。</span>
          </li>
        </ul>
        {messageFor('start')}
      </dialog>
    </>
  );
}
