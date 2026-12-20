import { describe, expect, it } from 'vitest';
import { branchesOf, openingsOf } from '../shared/index.js';
import type { PicturedScene } from '../shared/index.js';

const at = (id: string): PicturedScene => ({
  id,
  name: id.split('/').at(-1)!,
  depth: id.split('/').length - 1,
  mobile: { _tag: 'Absent' },
  desktop: { _tag: 'Absent' },
});

const SCENES = [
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

const ALONE = ['Cart:full', 'Cart:full/empties'].map((id): PicturedScene => ({
  ...at(id),
  kind: 'isolated',
}));

const said = (scenes: ReadonlyArray<PicturedScene>) =>
  branchesOf(scenes).map(({ after, scenes: own }) => ({
    after: after?.name ?? null,
    scenes: own.map(({ name }) => name),
  }));

describe('the screens of an app', () => {
  it('are kept by how the app opens, and an Actor alone by its own Scene', () => {
    const shots = {
      taking: false,
      refused: null,
      scenes: [...SCENES, ...ALONE],
    };
    const counted = (kind: 'app' | 'isolated') =>
      openingsOf(shots, kind).map(({ opening, scenes }) => [
        opening.name,
        scenes.length,
      ]);
    expect(counted('app')).toEqual([
      ['opens', 9],
      ['opens-offline', 2],
    ]);
    expect(counted('isolated')).toEqual([['Cart:full', 2]]);
  });

  it('run on in a line, and branch where one of several ways goes on', () => {
    expect(said(SCENES.slice(0, 9))).toEqual([
      { after: null, scenes: ['opens', 'goes', 'asks', 'closes'] },
      { after: 'asks', scenes: ['chooses', 'finishes', 'cancels'] },
      { after: 'chooses', scenes: ['fails', 'retries'] },
    ]);
    expect(said(SCENES.slice(9))).toEqual([
      { after: null, scenes: ['opens-offline', 'comes-back'] },
    ]);
  });
});
