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

const MILK = {
  title: 'Buy milk',
  done: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const DELETED = { computerId: COMPUTER, todo: MILK };

const DELETE_MILK = {
  _tag: 'DeleteAsked',
  computerId: COMPUTER,
  todoId: TODO,
  todo: MILK,
} as const;

const FAILED = [{ _tag: 'ChangeFailed', why: WHY }] as const;

const ADD_FAILED = {
  _tag: 'AddFailed',
  computerId: COMPUTER,
  title: 'Buy milk',
  why: WHY,
} as const;

const DELETE_DONE = { _tag: 'DeleteDone', deleted: DELETED } as const;

const COMMANDS = {
  add: [ADD_FAILED],
  'UpdateTodo.run': FAILED,
  'DeleteTodo.run': [...FAILED, DELETE_DONE],
  putBack: [{ _tag: 'UndoFailed', deleted: DELETED, why: WHY }] as const,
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

  it('closes the dialog without adding', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: 'Buy milk' })
        .send({ _tag: 'AddClosed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(s.running).toEqual([]);
    }));

  it('deletes a todo at once, and puts it back as it was', () =>
    story((s) => {
      s.send(DELETE_MILK).resolve('DeleteTodo.run', DELETE_DONE);
      expect(s.model.deleted).toEqual(DELETED);
      s.send({ _tag: 'UndoAsked' });
      expect(s.model.deleted).toBeNull();
      expect(s.running.find(({ name }) => name === 'putBack')).toMatchObject({
        args: { deleted: DELETED },
      });
      s.resolve('putBack');
    }));

  it('has nothing to undo for a todo that was not deleted', () =>
    story((s) => {
      s.send(DELETE_MILK).resolve('DeleteTodo.run', {
        _tag: 'ChangeFailed',
        why: WHY,
      });
      expect(s.model).toEqual({ problem: WHY, deleted: null });
      s.send({ _tag: 'UndoAsked' });
      expect(s.running).toEqual([]);
    }));

  it('keeps the undo of one todo when another could not be deleted', () =>
    story((s) => {
      s.send(DELETE_MILK).resolve('DeleteTodo.run', DELETE_DONE);
      s.send({ ...DELETE_MILK, todoId: 'another' });
      s.resolve('DeleteTodo.run', { _tag: 'ChangeFailed', why: WHY });
      expect(s.model).toEqual({ problem: WHY, deleted: DELETED });
    }));

  it('may undo again when the todo was not put back', () =>
    story((s) => {
      s.send(DELETE_MILK).resolve('DeleteTodo.run', DELETE_DONE);
      s.send({ _tag: 'UndoAsked' }).resolve('putBack', {
        _tag: 'UndoFailed',
        deleted: DELETED,
        why: WHY,
      });
      expect(s.model).toEqual({ problem: WHY, deleted: DELETED });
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
      s.resolve('UpdateTodo.run', {
        _tag: 'ChangeFailed',
        why: WHY,
      });
      expect(s.model.problem).toBe(WHY);
      s.send(change);
      expect(s.model.problem).toBeNull();
      s.resolve('UpdateTodo.run');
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

  it('keeps its rules in every Story of four steps: never closed, as each add, tick and delete is one more Command waiting on the server', () => {
    expect(
      Story.explore(
        Todos,
        {},
        {
          depth: 4,
          states: 30_000,
          commands: COMMANDS,
          invariant: addsOnlyWritten,
        },
      ).closed,
    ).toBe(false);
  });
});
