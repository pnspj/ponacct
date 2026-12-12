import { createContext, useContext } from 'react';
import { MODE_LABEL, type Mode } from '../domain/types';

/** The mode the app is in, for the few labels deep in the tree that differ by mode. */
export const ModeContext = createContext<Mode>('normal');
export const useMode = (): Mode => useContext(ModeContext);

/** What each mode's book starts from. */
export const START_LABEL: Record<Mode, string> = { normal: '開始残高', closing: '前T/B' };

/** The confirmation before one mode's book is replaced, saying when it also switches modes. */
export const replaceWarning = (target: Mode, current: Mode): string => {
  const what = `${MODE_LABEL[target]}モードの仕訳・勘定科目・${START_LABEL[target]}`;
  return target === current
    ? `現在の${what}はすべて置き換わります。よろしいですか？`
    : `${MODE_LABEL[target]}モードに切り替えて、${what}を置き換えます。よろしいですか？`;
};
