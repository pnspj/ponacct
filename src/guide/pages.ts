// The guide's pages, in reading order. The sidebar, the previous/next links and the URLs all come from here.

import type { ComponentType } from 'react';
import type { Prefs } from '../theme/theme';
import { AccountList } from './pages/AccountList';
import { Accounts } from './pages/Accounts';
import { Badges } from './pages/Badges';
import { Compound } from './pages/Compound';
import { Data } from './pages/Data';
import { Display } from './pages/Display';
import { Entry } from './pages/Entry';
import { Exam1 } from './pages/Exam1';
import { Exam2 } from './pages/Exam2';
import { Exam3Corrections } from './pages/Exam3Corrections';
import { Exam3Flow } from './pages/Exam3Flow';
import { Exam3Recipes } from './pages/Exam3Recipes';
import { Modes } from './pages/Modes';
import { Notebook } from './pages/Notebook';
import { Opening } from './pages/Opening';
import { Reports } from './pages/Reports';
import { Roles } from './pages/Roles';

/** What every page body gets: the display settings, for the pages that draw or change them. */
export interface PageProps {
  readonly prefs: Prefs;
  readonly dark: boolean;
  readonly onPrefs: (prefs: Prefs) => void;
}

export interface GuidePage {
  readonly id: string;
  readonly title: string;
  readonly group: string;
  readonly Body: ComponentType<PageProps>;
}

const group = (title: string, pages: readonly Omit<GuidePage, 'group'>[]) => ({ title, pages: pages.map((p) => ({ ...p, group: title })) });

export const GROUPS = [
  group('ponacct の基本', [
    { id: 'badges', title: 'バッジの読み方', Body: Badges },
    { id: 'entry', title: '仕訳を入力する', Body: Entry },
    { id: 'accounts', title: '勘定科目を選ぶ・追加する', Body: Accounts },
    { id: 'compound', title: '複合仕訳', Body: Compound },
    { id: 'reports', title: '帳票への反映', Body: Reports },
  ]),
  group('ponacct の機能', [
    { id: 'modes', title: 'モード（通常／決算整理）', Body: Modes },
    { id: 'account-list', title: '勘定科目の管理', Body: AccountList },
    { id: 'opening', title: '開始残高／前T/B', Body: Opening },
    { id: 'display', title: '表示と配色', Body: Display },
    { id: 'data', title: 'データ', Body: Data },
  ]),
  group('ponacct の活用', [
    { id: 'notebook', title: 'ノートとして使う', Body: Notebook },
    { id: 'roles', title: '勘定科目の役割を覚える', Body: Roles },
  ]),
  group('試験対策', [
    { id: 'exam-1', title: '第1問：仕訳', Body: Exam1 },
    { id: 'exam-2', title: '第2問：勘定記入', Body: Exam2 },
    { id: 'exam-3-flow', title: '第3問：決算整理の流れ', Body: Exam3Flow },
    { id: 'exam-3-recipes', title: '第3問：決算整理仕訳のレシピ', Body: Exam3Recipes },
    { id: 'exam-3-corrections', title: '第3問：未処理事項と訂正', Body: Exam3Corrections },
  ]),
] as const;

export const PAGES: readonly GuidePage[] = GROUPS.flatMap((g) => g.pages);

/** Section links of the single-page guide (before v1.2), so old bookmarks still land somewhere sensible. */
const LEGACY: Readonly<Record<string, string>> = { basics: 'entry', features: 'modes', colors: 'display', study: 'exam-1' };

/** Where a `#guide…` hash points: the landing page (no page), a page, and maybe a heading in it. */
export interface Route {
  readonly page: GuidePage | null;
  readonly heading: string | null;
}

/** `#guide` → landing, `#guide/<page>` → page, `#guide/<page>/<heading>` → heading. Unknown pages fall back to landing. */
export function parseRoute(hash: string): Route {
  const [, id = '', heading = ''] = /^#guide(?:\/([^/]*))?(?:\/(.*))?$/.exec(hash) ?? [];
  const pageId = LEGACY[id] ?? id;
  const page = PAGES.find((p) => p.id === pageId) ?? null;
  return { page, heading: page && heading ? decodeURIComponent(heading) : null };
}

export const pageHref = (id: string, heading?: string) => `#guide/${id}${heading ? `/${heading}` : ''}`;
