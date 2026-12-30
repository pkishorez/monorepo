import { describe, expect, it } from 'vitest';
import { shownTab, presentTabs } from '../shared/index.ts';

describe('the tabs', () => {
  it('are Actors and Console, with Play and Fakes only on fakes', () => {
    expect(presentTabs({ fakes: false, heard: [true] })).toEqual([
      'actors',
      'console',
    ]);
    expect(presentTabs({ fakes: true, heard: [true, true] })).toEqual([
      'play',
      'fakes',
      'actors',
      'console',
    ]);
  });

  it('wait until every part has answered', () => {
    expect(presentTabs({ fakes: true, heard: [true, false] })).toEqual([]);
  });

  it('show the first tab when the one kept is gone', () => {
    expect(shownTab('fakes', ['actors', 'console'])).toBe('actors');
    expect(shownTab('console', ['actors', 'console'])).toBe('console');
    expect(shownTab('actors', [])).toBeNull();
  });
});
