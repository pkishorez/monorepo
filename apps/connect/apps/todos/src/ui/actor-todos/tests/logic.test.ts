import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Todos } from '../index.ts';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof Todos>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Todos), use)));

const COMPUTER = 'ada-macbook';

const TODO = '0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f';

const WHY = 'Ada-Mini cannot be reached';

const FAILED = [{ _tag: 'ChangeFailed', why: WHY }] as const;

const ADD_FAILED = {
  _tag: 'AddFailed',
  computerId: COMPUTER,
  title: 'Buy milk',
  why: WHY,
} as const;

const COMMANDS = {
  add: [ADD_FAILED],
  'SetDone.run': FAILED,
  'DeleteTodo.run': FAILED,
  'Computers.choose': [],
};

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

describe('Todos', () => {
  it('lists, then opens the dialog and adds what was written, trimmed', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Listing' });
      s.send({ _tag: 'AddOpened' });
      expect(s.state).toEqual({
        _tag: 'Adding',
        title: '',
        computerId: null,
        problem: null,
      });
      s.send({ _tag: 'TitleChanged', title: '  Buy milk ' });
      s.send({ _tag: 'AddConfirmed', computerId: COMPUTER });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'add',
        args: { computerId: COMPUTER, title: 'Buy milk' },
      });
      s.expectRunning('add').resolve('add');
    }));

  it('adds nothing for a blank title, and keeps the dialog open', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: '  ' })
        .send({ _tag: 'AddConfirmed', computerId: COMPUTER });
      expect(s.state).toEqual({
        _tag: 'Adding',
        title: '  ',
        computerId: null,
        problem: null,
      });
      expect(s.running.some(({ name }) => name === 'add')).toBe(false);
    }));

  it('opens the title’s drawer, and closes it', () =>
    story((s) => {
      s.send({ _tag: 'TitleOpened' });
      expect(s.state).toEqual({ _tag: 'TitleOpen' });
      s.send({ _tag: 'TitleClosed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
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

  it('ticks a todo in any State', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' });
      s.send({
        _tag: 'DoneChanged',
        computerId: COMPUTER,
        todoId: TODO,
        done: true,
      });
      expect(s.state).toMatchObject({ _tag: 'Adding' });
      s.expectRunning('SetDone.run').resolve('SetDone.run');
    }));

  it('asks before it deletes a todo', () =>
    story((s) => {
      const asked = {
        _tag: 'DeleteOpened',
        computerId: COMPUTER,
        todoId: TODO,
      } as const;
      s.send(asked).send({ _tag: 'DeleteClosed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(s.running).toEqual([]);
      s.send(asked).send({ _tag: 'DeleteConfirmed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
      s.expectRunning('DeleteTodo.run').resolve('DeleteTodo.run');
    }));

  it('remembers where a new todo goes while its title changes', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'PlacePicked', computerId: COMPUTER })
        .send({ _tag: 'TitleChanged', title: 'Buy milk' });
      expect(s.state).toEqual({
        _tag: 'Adding',
        title: 'Buy milk',
        computerId: COMPUTER,
        problem: null,
      });
    }));

  it('opens the dialog again as it was when the todo was not saved', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: 'Buy milk' })
        .send({ _tag: 'AddConfirmed', computerId: COMPUTER })
        .resolve('add', ADD_FAILED);
      expect(s.state).toEqual({
        _tag: 'Adding',
        title: 'Buy milk',
        computerId: COMPUTER,
        problem: WHY,
      });
      s.send({ _tag: 'TitleChanged', title: 'Buy oat milk' });
      expect(s.state).toMatchObject({ problem: null });
    }));

  it('leaves another todo being written alone when one was not saved', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: 'Buy milk' })
        .send({ _tag: 'AddConfirmed', computerId: COMPUTER })
        .send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: 'Call Ben' })
        .resolve('add', ADD_FAILED);
      expect(s.state).toMatchObject({ title: 'Call Ben', problem: null });
      expect(s.model.problem).toBe(WHY);
    }));

  it('says why a change was not saved, until the next one', () =>
    story((s) => {
      const change = {
        _tag: 'DoneChanged',
        computerId: COMPUTER,
        todoId: TODO,
        done: true,
      } as const;
      s.send(change);
      s.resolve('SetDone.run', {
        _tag: 'ChangeFailed',
        why: WHY,
      });
      expect(s.model.problem).toBe(WHY);
      s.send(change);
      expect(s.model.problem).toBeNull();
      s.resolve('SetDone.run');
    }));

  it('shows one Computer when it is chosen', () =>
    story((s) => {
      s.send({ _tag: 'ComputerChosen', computerId: COMPUTER });
      s.expectRunning('Computers.choose').resolve('Computers.choose');
    }));

  it('never adds a blank or untrimmed title, in any Story', () =>
    Effect.runPromise(
      Story.check(
        Todos,
        {},
        {
          commands: COMMANDS,
          invariant: addsOnlyWritten,
          runs: 200,
        },
      ),
    ));

  it('keeps its rules in every Story of five steps: never closed, as each add, tick and delete is one more Command waiting on the server', () => {
    expect(
      Story.explore(
        Todos,
        {},
        {
          depth: 5,
          commands: COMMANDS,
          invariant: addsOnlyWritten,
        },
      ).closed,
    ).toBe(false);
  });
});
