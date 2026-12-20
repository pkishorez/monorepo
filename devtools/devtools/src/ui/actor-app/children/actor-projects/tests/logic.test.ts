import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Projects } from '../index.js';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof Projects>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Projects), use)));

const KESTACK = '~/code/kestack';

describe('Projects', () => {
  it('opens a fresh folder picker each time, at the home folder', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' });
      expect(s.state).toEqual({ _tag: 'Choosing', refused: null });
      expect(s.children.picker).toEqual([
        {
          key: '1',
          input: undefined,
          props: { hidden: false, opening: false, refused: null },
        },
      ]);
      s.send({ _tag: 'Dismissed' }).send({ _tag: 'AddAsked' });
      expect(s.children.picker?.map(({ key }) => key)).toEqual(['2']);
    }));

  it('adds the repository opened, and highlights it', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' }).childEmit('picker', '1', {
        _tag: 'Opened',
        folder: KESTACK,
      });
      expect(s.state).toEqual({ _tag: 'Adding', folder: KESTACK });
      expect(s.children.picker?.[0]?.props).toEqual({
        hidden: false,
        opening: true,
        refused: null,
      });
      s.resolve('add', { _tag: 'Added', id: 'kestack' });
      expect(s.state).toEqual({ _tag: 'Idle' });
      expect(s.model.highlighted).toBe('kestack');
    }));

  it('remembers hidden folders shown, for every picker it opens after', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' }).childEmit('picker', '1', {
        _tag: 'HiddenShown',
        shown: true,
      });
      expect(s.children.picker?.[0]?.props.hidden).toBe(true);
      s.send({ _tag: 'Dismissed' }).send({ _tag: 'AddAsked' });
      expect(s.children.picker?.[0]?.props.hidden).toBe(true);
    }));

  it('says why a folder was refused, and lets another be opened', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' })
        .childEmit('picker', '1', { _tag: 'Opened', folder: '~/code' })
        .resolve('add', {
          _tag: 'Refused',
          message: '~/code is not the top folder of a git repository.',
        });
      expect(s.state).toEqual({
        _tag: 'Choosing',
        refused: '~/code is not the top folder of a git repository.',
      });
      expect(s.children.picker?.[0]?.props.refused).toContain('~/code');
      s.childEmit('picker', '1', { _tag: 'Opened', folder: KESTACK });
      expect(s.state).toEqual({ _tag: 'Adding', folder: KESTACK });
    }));

  it('forgets a Project it is told to Remove, and its highlight', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' })
        .childEmit('picker', '1', { _tag: 'Opened', folder: KESTACK })
        .resolve('add', { _tag: 'Added', id: 'kestack' })
        .send({ _tag: 'RemoveAsked', id: 'kestack' });
      expect(s.model.highlighted).toBeNull();
      expect(s.running).toEqual([
        { kind: 'command', name: 'remove', args: { id: 'kestack' } },
      ]);
      s.resolve('remove', { _tag: 'Removed' });
    }));

  it('keeps its rules in every Story of six steps: never closed, as each opening counts up to key a fresh picker', () => {
    expect(
      Story.explore(
        Projects,
        {},
        {
          depth: 6,
          workers: {
            add: [
              { _tag: 'Added', id: 'kestack' },
              { _tag: 'Refused', message: 'No.' },
            ],
          },
          commands: { remove: [{ _tag: 'Removed' }] },
          invariant: ({ state, model, children }) =>
            (state._tag === 'Choosing' ||
              state._tag === 'Adding' ||
              model.highlighted === null ||
              model.highlighted === 'kestack') &&
            (children.picker?.length ?? 0) === 1,
        },
      ).closed,
    ).toBe(false);
  });
});
