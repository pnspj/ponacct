import { useRef, useState, type ChangeEvent } from 'react';
import { presetBook } from '../domain/book';
import { SAMPLES } from '../domain/samples';
import { exportFile, importFile, type Imported, type Slots } from '../domain/storage';
import { MODE_LABEL, type Book, type Mode } from '../domain/types';
import { replaceWarning, START_LABEL } from './mode';
import { SaveSlots } from './SaveSlots';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  mode: Mode;
  /** Both modes' working books (the dialog is shared by the modes). */
  books: Readonly<Record<Mode, Book>>;
  /** Replace one mode's book and switch to that mode. */
  onLoad: (mode: Mode, book: Book) => void;
  /** Rename the current mode's book. */
  onTitle: (title: string) => void;
  /** Replace the books a file brought and switch to its mode. */
  onImport: (books: Imported['books'], mode: Mode) => void;
  slots: Slots;
  onSlots: (slots: Slots) => void;
}

const importWarning = (file: Imported): string => {
  const slots = file.slots ? 'と、セーブデータ（5枠）' : '';
  return file.books.closing
    ? `通常モード・決算整理モードの現在のデータ${slots}はすべて置き換わります。よろしいですか？`
    : `通常モードの現在のデータ${slots}はすべて置き換わります（決算整理モードのデータは残ります）。よろしいですか？`;
};

/** Each section shows the outcome of its own buttons right below them. */
type Section = 'slots' | 'file' | 'start';

const stamp = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

const countSlots = (slots: Slots) => slots.filter(Boolean).length;

/** Header menu for whole-book operations, shared by both modes: save slots, export, import, samples and reset. */
export function DataMenu({ mode, books, onLoad, onTitle, onImport, slots, onSlots }: Props) {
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

  const load = (target: Mode, next: Book, done: string) => {
    if (!window.confirm(replaceWarning(target, mode))) return;
    onLoad(target, next);
    say('start')(done);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportFile({ mode, books }, slots)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `ponacct-${stamp(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const saved = countSlots(slots);
    say('file')(
      `通常モード（仕訳${books.normal.journals.length}件）・決算整理モード（仕訳${books.closing.journals.length}件）${saved ? `とセーブデータ${saved}件` : ''}をエクスポートしました`,
    );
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
    if (!window.confirm(importWarning(next))) return;
    // A file from before the closing mode holds only a normal-mode book (and maybe slots).
    onImport(next.books, next.mode ?? 'normal');
    if (next.slots) onSlots(next.slots);
    const parts = [
      `通常モード（仕訳${next.books.normal.journals.length}件）`,
      ...(next.books.closing ? [`決算整理モード（仕訳${next.books.closing.journals.length}件）`] : []),
      ...(next.slots ? [`セーブデータ${countSlots(next.slots)}件`] : []),
    ];
    say('file')(`${file.name} から${parts.join('・')}をインポートしました`);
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
        <p className="data-note">現在のデータ ＝ 現在のモード（{MODE_LABEL[mode]}）で画面に出ている勘定科目・仕訳・{START_LABEL[mode]}</p>

        <h3 className="data-heading">セーブデータ</h3>
        <p className="data-note">現在のデータをこのブラウザーの中に5つまで保存できます。</p>
        <SaveSlots mode={mode} book={books[mode]} slots={slots} onSlots={onSlots} onLoad={onLoad} onTitle={onTitle} onMessage={say('slots')} />
        {messageFor('slots')}

        <h3 className="data-heading">ファイル</h3>
        <p className="data-note">両モードの現在のデータとセーブデータを、まとめて1つの JSON ファイルとして扱います。</p>
        <ul className="data-actions">
          <li>
            <button type="button" className="icon-btn" onClick={download}>エクスポート</button>
            <span>ファイルをダウンロードします。</span>
          </li>
          <li>
            <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()}>インポート</button>
            <span>ファイルをアップロードして、両モードの現在のデータとセーブデータを置き換えます。</span>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} />
          </li>
        </ul>
        {messageFor('file')}

        <h3 className="data-heading">新しく始める</h3>
        <p className="data-note">サンプルは、そのモードに切り替えてからそのモードのデータを置き換えます。セーブデータは残ります。</p>
        <ul className="data-actions">
          {SAMPLES.map((s) => (
            <li key={s.key}>
              <button type="button" className="icon-btn" onClick={() => load(s.mode, s.book(), `サンプル「${s.label}」を読み込みました`)}>
                サンプル：{s.label}〔{MODE_LABEL[s.mode]}〕
              </button>
              <span>{s.description}</span>
            </li>
          ))}
          <li>
            <button type="button" className="icon-btn danger" onClick={() => load(mode, presetBook(mode), `${MODE_LABEL[mode]}モードを初期状態に戻しました`)}>
              初期状態に戻す
            </button>
            <span>現在のモード（{MODE_LABEL[mode]}）の勘定科目をプリセットに、仕訳・{START_LABEL[mode]}を0件の状態に戻します。</span>
          </li>
        </ul>
        {messageFor('start')}
      </dialog>
    </>
  );
}
