import { useRef, useState, type ChangeEvent } from 'react';
import { presetBook } from '../domain/book';
import { SAMPLES } from '../domain/samples';
import { exportBook, importBook } from '../domain/storage';
import type { Book } from '../domain/types';

interface Props {
  book: Book;
  onLoad: (book: Book) => void;
}

const REPLACE_WARNING = '今の仕訳・勘定科目・開始残高はすべて置き換わります。よろしいですか？';

const stamp = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

/** Header menu for whole-book operations: export, import, samples and reset. */
export function DataMenu({ book, onLoad }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const open = () => {
    setMessage('');
    dialogRef.current?.showModal();
  };

  const load = (next: Book, done: string) => {
    if (!window.confirm(REPLACE_WARNING)) return;
    onLoad(next);
    setMessage(done);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportBook(book)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `ponacct-${stamp(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage(`仕訳${book.journals.length}件・勘定科目${book.accounts.length}件を保存しました`);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const next = importBook(await file.text());
    if (!next) {
      setMessage(`${file.name} は ponacct のデータとして読み込めませんでした`);
      return;
    }
    load(next, `${file.name} から仕訳${next.journals.length}件・勘定科目${next.accounts.length}件を読み込みました`);
  };

  return (
    <>
      <button type="button" className="icon-btn header-btn" onClick={open}>データ</button>
      <dialog
        ref={dialogRef}
        className="data-dialog"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={() => dialogRef.current?.close()}>
          ×
        </button>
        <h2>データ</h2>
        <dl className="data-items">
          <dt>エクスポート</dt>
          <dd>
            <button type="button" className="icon-btn" onClick={download}>ファイルに保存</button>
            <span>今の仕訳・勘定科目・開始残高を JSON ファイルに保存します。</span>
          </dd>
          <dt>インポート</dt>
          <dd>
            <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()}>ファイルを選択</button>
            <span>保存した JSON ファイルを読み込み、今のデータと置き換えます。</span>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} />
          </dd>
          <dt>サンプル</dt>
          {SAMPLES.map((s) => (
            <dd key={s.key}>
              <button type="button" className="icon-btn" onClick={() => load(s.book(), `サンプル「${s.label}」を読み込みました`)}>
                {s.label}
              </button>
              <span>{s.description}</span>
            </dd>
          ))}
          <dt>初期化</dt>
          <dd>
            <button type="button" className="icon-btn danger" onClick={() => load(presetBook(), '初期状態に戻しました')}>
              初期状態に戻す
            </button>
            <span>勘定科目をプリセットの25科目に戻し、仕訳と開始残高を消します。</span>
          </dd>
        </dl>
        {message && <p className="data-message" role="status">{message}</p>}
      </dialog>
    </>
  );
}
