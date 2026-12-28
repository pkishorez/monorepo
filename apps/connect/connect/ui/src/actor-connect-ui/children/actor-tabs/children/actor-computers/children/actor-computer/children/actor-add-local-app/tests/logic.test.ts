import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { AddLocalApp } from '../index.ts';

const props = {
  computer: 'Ada-Mini',
  reach: { address: 'https://ada-mini.test', key: 'one' },
  added: [],
};

const found = {
  folder: '/Users/ada/local-apps/habits',
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'What you keep doing',
  buildsWith: 'pnpm run build',
  output: 'dist',
};

const { folder, id, icon, description } = found;

const naming = () => {
  const s = Story.start(AddLocalApp, { props });
  s.send({ _tag: 'AppPicked', found });
  return s;
};

describe('AddLocalApp', () => {
  it('starts at the home folder, and goes into others', () => {
    const s = Story.start(AddLocalApp, { props });
    expect(s.model.path).toBeNull();
    s.send({ _tag: 'FolderEntered', path: '/Users/ada/local-apps' });
    expect(s.model.path).toBe('/Users/ada/local-apps');
  });

  it('names the App as its folder does, until another name is typed', () => {
    const s = naming();
    expect(s.state).toMatchObject({ _tag: 'Naming', name: 'Habits' });
    s.send({ _tag: 'NameTyped', name: ' My habits ' });
    s.send({ _tag: 'AddAsked' });
    s.emitted({
      _tag: 'Chosen',
      folder,
      app: { id, name: 'My habits', icon, description },
    });
  });

  it('keeps the App’s own name when none is typed', () => {
    const s = naming();
    s.send({ _tag: 'NameTyped', name: '  ' });
    s.send({ _tag: 'AddAsked' });
    s.emitted({
      _tag: 'Chosen',
      folder,
      app: { id, name: 'Habits', icon, description },
    });
  });

  it('goes back to the folder it was in', () => {
    const s = Story.start(AddLocalApp, { props });
    s.send({ _tag: 'FolderEntered', path: '/Users/ada/local-apps' });
    s.send({ _tag: 'AppPicked', found });
    s.send({ _tag: 'BackAsked' });
    expect(s.state).toEqual({ _tag: 'Choosing' });
    expect(s.model.path).toBe('/Users/ada/local-apps');
  });

  it('never has an App to name without its folder, in every Story', () => {
    expect(
      Story.explore(
        AddLocalApp,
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
