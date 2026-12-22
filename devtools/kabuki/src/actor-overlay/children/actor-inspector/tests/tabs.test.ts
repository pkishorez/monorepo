import { describe, expect, it } from 'vitest';
import { shownTab, presentTabs } from '../shared/index.ts';

describe('the tabs', () => {
  it('are Actors and Console, with Scenes and World only on fakes', () => {
    expect(presentTabs({ scenes: false, fakes: false, heard: [true] })).toEqual(
      ['actors', 'console'],
    );
    expect(
      presentTabs({ scenes: true, fakes: true, heard: [true, true] }),
    ).toEqual(['actors', 'scenes', 'world', 'console']);
  });

  it('wait until every part has answered', () => {
    expect(
      presentTabs({ scenes: true, fakes: true, heard: [true, false] }),
    ).toEqual([]);
  });

  it('show the first tab when the one kept is gone', () => {
    expect(shownTab('world', ['actors', 'console'])).toBe('actors');
    expect(shownTab('console', ['actors', 'console'])).toBe('console');
    expect(shownTab('actors', [])).toBeNull();
  });
});
