import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { App } from '../index.ts';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof App>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(App), use)));

const TODO = '0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f';

interface Seen {
  readonly running: ReadonlyArray<{
    readonly kind: string;
    readonly name: string;
    readonly args?: unknown;
  }>;
}

const addsOnlyWritten = ({ running }: Seen) =>
  running.every(
    (ran) =>
      ran.kind !== 'command' ||
      ran.name !== 'add' ||
      (typeof ran.args === 'object' &&
        ran.args !== null &&
        'title' in ran.args &&
        typeof ran.args.title === 'string' &&
        ran.args.title !== '' &&
        ran.args.title === ran.args.title.trim()),
  );

describe('App', () => {
  it('lists, then opens the dialog and adds what was written, trimmed', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Listing' });
      s.send({ _tag: 'AddOpened' });
      expect(s.state).toEqual({ _tag: 'Adding', title: '' });
      s.send({ _tag: 'TitleChanged', title: '  Buy milk ' });
      s.send({ _tag: 'AddConfirmed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'add',
        args: { title: 'Buy milk' },
      });
      s.expectRunning('add').resolve('add');
    }));

  it('adds nothing for a blank title, and keeps the dialog open', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: '  ' })
        .send({ _tag: 'AddConfirmed' });
      expect(s.state).toEqual({ _tag: 'Adding', title: '  ' });
      expect(s.running).toEqual([]);
    }));

  it('closes the dialog without adding', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: 'Buy milk' })
        .send({ _tag: 'AddClosed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(s.running).toEqual([]);
    }));

  it('ticks and deletes a todo in any State', () =>
    story((s) => {
      s.send({ _tag: 'DoneChanged', todoId: TODO, done: true });
      s.expectRunning('SetDone.run').resolve('SetDone.run');
      s.send({ _tag: 'AddOpened' });
      s.send({ _tag: 'TodoDeleted', todoId: TODO });
      expect(s.state).toEqual({ _tag: 'Adding', title: '' });
      s.expectRunning('DeleteTodo.run').resolve('DeleteTodo.run');
    }));

  it('never adds a blank or untrimmed title, in any Story', () =>
    Effect.runPromise(
      Story.check(
        App,
        {},
        {
          commands: { add: [], 'SetDone.run': [], 'DeleteTodo.run': [] },
          invariant: addsOnlyWritten,
          runs: 200,
        },
      ),
    ));

  it('keeps its rules in every Story of six steps: never closed, as each add, tick and delete is one more Command waiting on the server', () => {
    expect(
      Story.explore(
        App,
        {},
        {
          depth: 6,
          commands: { add: [], 'SetDone.run': [], 'DeleteTodo.run': [] },
          invariant: addsOnlyWritten,
        },
      ).closed,
    ).toBe(false);
  });
});
