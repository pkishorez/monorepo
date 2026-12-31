import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { AddFolder } from '../index.ts';

const props = {
  computer: 'Ada-Mini',
  reach: { address: 'https://ada-mini.test', key: 'one' },
  added: [],
};

const found = {
  folder: '/Users/ada/local-apps/habits',
  app: {
    id: 'habits',
    name: 'Habits',
    icon: 'sprout',
    description: 'What you keep doing',
  },
};

describe('AddFolder', () => {
  it('starts at the home folder, and goes into others', () => {
    const s = Story.start(AddFolder, { props });
    expect(s.model.path).toBeNull();
    s.send({ _tag: 'FolderEntered', path: '/Users/ada/local-apps' });
    expect(s.model.path).toBe('/Users/ada/local-apps');
  });

  it('asks before it adds the App picked', () => {
    const s = Story.start(AddFolder, { props });
    s.send({ _tag: 'AppPicked', found });
    expect(s.state).toEqual({ _tag: 'Asking', found });
    s.send({ _tag: 'AddAsked' });
    s.emitted({ _tag: 'Chosen', ...found });
  });

  it('goes back to the folder it was in', () => {
    const s = Story.start(AddFolder, { props });
    s.send({ _tag: 'FolderEntered', path: '/Users/ada/local-apps' });
    s.send({ _tag: 'AppPicked', found });
    s.send({ _tag: 'BackAsked' });
    expect(s.state).toEqual({ _tag: 'Choosing' });
    expect(s.model.path).toBe('/Users/ada/local-apps');
  });

  it('never asks about an App without its folder, in every Story', () => {
    expect(
      Story.explore(
        AddFolder,
        { props },
        {
          depth: 6,
          invariant: ({ state }) =>
            state._tag === 'Choosing' || state.found.folder !== '',
        },
      ).closed,
    ).toBe(true);
  });
});
