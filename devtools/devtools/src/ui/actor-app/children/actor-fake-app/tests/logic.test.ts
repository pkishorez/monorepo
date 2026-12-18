import { describe, expect, it } from 'vitest';
import { branchesOf, openingsOf } from '../logic/shared/index.js';
import type { PicturedStory } from '../logic/shared/index.js';

const at = (id: string): PicturedStory => ({
  id,
  name: id.split('/').at(-1)!,
  depth: id.split('/').length - 1,
  mobile: { _tag: 'Absent' },
  desktop: { _tag: 'Absent' },
});

const STORIES = [
  'opens',
  'opens/goes',
  'opens/goes/asks',
  'opens/goes/asks/chooses',
  'opens/goes/asks/chooses/finishes',
  'opens/goes/asks/chooses/fails',
  'opens/goes/asks/chooses/fails/retries',
  'opens/goes/asks/chooses/cancels',
  'opens/goes/asks/closes',
  'opens-offline',
  'opens-offline/comes-back',
].map(at);

const said = (stories: ReadonlyArray<PicturedStory>) =>
  branchesOf(stories).map(({ after, stories: own }) => ({
    after: after?.name ?? null,
    stories: own.map(({ name }) => name),
  }));

describe('the screens of an app', () => {
  it('are kept by how the app opens', () => {
    expect(
      openingsOf({ taking: false, refused: null, stories: STORIES }).map(
        ({ opening, stories }) => [opening.name, stories.length],
      ),
    ).toEqual([
      ['opens', 9],
      ['opens-offline', 2],
    ]);
  });

  it('run on in a line, and branch where one of several ways goes on', () => {
    expect(said(STORIES.slice(0, 9))).toEqual([
      { after: null, stories: ['opens', 'goes', 'asks', 'closes'] },
      { after: 'asks', stories: ['chooses', 'finishes', 'cancels'] },
      { after: 'chooses', stories: ['fails', 'retries'] },
    ]);
    expect(said(STORIES.slice(9))).toEqual([
      { after: null, stories: ['opens-offline', 'comes-back'] },
    ]);
  });
});
