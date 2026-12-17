import { useEffect, useRef } from 'react';
import type { Sample } from '../domain/samples';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  /** The sample offered (normal mode); the other one is mentioned as being in the データ menu. */
  sample: Sample;
  onSample: () => void;
  /** Called however the dialog closes: a choice, キャンセル, Esc or the backdrop. */
  onClose: () => void;
}

/** Shown once, to a first visitor with nothing entered: a way to a sample or the guide instead of an empty form. */
export function WelcomeDialog({ sample, onSample, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose();
  const close = () => ref.current?.close();

  useEffect(() => {
    const d = ref.current;
    // StrictMode runs this twice; showModal on an open dialog throws in some browsers.
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="welcome-dialog" aria-labelledby="welcome-title" onClose={onClose} {...backdrop}>
      <h2 id="welcome-title">カラフル簿記 ponacct へようこそ！</h2>
      <p className="welcome-lead">仕訳を入力すると、勘定科目の分類と増減がバッジの色と形で見える、複式簿記の学習アプリです。</p>
      <ul className="welcome-actions">
        <li>
          <button
            type="button"
            className="icon-btn primary"
            onClick={() => {
              onSample();
              close();
            }}
          >
            サンプルを開く
          </button>
          <span>「{sample.label}」を読み込みます。{sample.description}</span>
        </li>
        <li>
          {/* Same tab: from the guide, the sample buttons and アプリを開く come back here instead of a second app tab. */}
          <a className="icon-btn" href="#guide">ガイドを読む</a>
          <span>使い方と、簿記3級の学習での使い方を紹介します。</span>
        </li>
      </ul>
      <p className="welcome-note">ガイドはヘッダーの「ガイド」から、サンプル（決算整理モードの問題も）は「データ」から、いつでも開けます。</p>
      <div className="welcome-foot">
        <button type="button" className="icon-btn" onClick={close}>キャンセル（何もせず閉じる）</button>
      </div>
    </dialog>
  );
}
