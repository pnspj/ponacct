import { describe, expect, it } from 'vitest';
import { PAGES, parseRoute } from './pages';

describe('guide pages', () => {
  it('have unique ids', () => {
    expect(new Set(PAGES.map((p) => p.id)).size).toBe(PAGES.length);
  });

  it('resolve the landing page, pages and headings', () => {
    expect(parseRoute('#guide')).toEqual({ page: null, heading: null });
    expect(parseRoute('#guide/').page).toBeNull();
    expect(parseRoute('#guide/entry')).toMatchObject({ page: { id: 'entry' }, heading: null });
    expect(parseRoute('#guide/exam-3-recipes/bad-debts')).toMatchObject({ page: { id: 'exam-3-recipes' }, heading: 'bad-debts' });
  });

  it('send unknown pages to the landing page and old section links to their new page', () => {
    expect(parseRoute('#guide/nowhere/x')).toEqual({ page: null, heading: null });
    expect(parseRoute('#guide/quick').page).toBeNull();
    expect(parseRoute('#guide/badges').page?.id).toBe('badges');
    expect(parseRoute('#guide/colors').page?.id).toBe('display');
    expect(parseRoute('#guide/study').page?.id).toBe('exam-1');
  });
});
