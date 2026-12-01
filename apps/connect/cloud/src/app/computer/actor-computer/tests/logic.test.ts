import { describe, expect, it } from 'vitest';
import {
  NOTHING_SAVED,
  type Computer,
  type Saved,
} from '../../../logic/shared/index.ts';
import { init, updates } from '../logic/index.ts';
import { openOf, shownProblemOf } from '../logic/shared/index.ts';

const computer = (names: ReadonlyArray<string>): Computer => ({
  id: 'ada',
  name: 'Ada-MacBook',
  version: '0.1.0',
  url: null,
  key: 'key',
  lastSeen: 0,
  outdated: false,
  instances: names.map((name) => ({
    plugin: 'todos',
    name,
    runner: 'process',
    running: true,
    hash: '',
    status: null,
  })),
});

const savedWith = (names: ReadonlyArray<string>): Saved => ({
  ...NOTHING_SAVED,
  account: 'acct-1',
  heard: true,
  computers: [computer(names)],
  plugins: [
    { name: 'todos', about: '', mcp: true, hash: '', minConnect: '0.0.1' },
  ],
  live: true,
});

type Held = Parameters<NonNullable<typeof updates.AddOpened>>[1];

const heldOf = (model: Held['model'], saved: Saved) =>
  ({ model, data: { saved: { status: 'ready', value: saved } } }) as never;

const step = (
  held: { model: Held['model']; saved: Saved },
  message: { readonly _tag: keyof typeof updates } & Record<string, unknown>,
) => {
  const update = updates[message._tag] as (
    m: unknown,
    h: never,
  ) => {
    readonly model?: Partial<Held['model']>;
  };
  const next = update(message, heldOf(held.model, held.saved));
  return { ...held, model: { ...held.model, ...next.model } };
};

const opened = () => {
  const model = init({ id: 'ada' }).model as Held['model'];
  return step(
    { model, saved: savedWith(['default']) },
    { _tag: 'AddOpened', plugin: 'todos' },
  );
};

describe('the Add instance sheet', () => {
  it('starts with no name when the Plugin already has default', () => {
    expect(opened().model.adding?.name).toBe('');
  });

  it('keeps a refused name’s error through every list refresh, until the User edits the name', () => {
    let held = step(opened(), { _tag: 'NameTyped', name: 'work' });
    held = step(held, { _tag: 'AddSubmitted' });
    expect(held.model.adding?.pending).toBe(true);
    held = step(held, { _tag: 'AddFailed', reason: 'InstanceExists' });
    held = { ...held, saved: savedWith(['default', 'work']) };
    held = { ...held, saved: savedWith(['default', 'work', 'other']) };
    expect(held.model.adding?.failed).toBe('InstanceExists');
    expect(held.model.adding?.pending).toBe(false);
    held = step(held, { _tag: 'NameTyped', name: 'work-2' });
    expect(held.model.adding?.failed).toBeNull();
  });

  it('shows no name check while the add is on its way, so the new row never reads as taken', () => {
    let held = step(opened(), { _tag: 'NameTyped', name: 'work' });
    held = step(held, { _tag: 'AddSubmitted' });
    const pending = held.model.adding!;
    expect(
      shownProblemOf(
        heldOf(held.model, savedWith(['default', 'work'])),
        pending,
      ),
    ).toBeNull();
    expect(
      shownProblemOf(heldOf(held.model, savedWith(['default', 'work'])), {
        ...pending,
        pending: false,
      }),
    ).toEqual({ _tag: 'Taken' });
  });
});

describe('picking an Instance beside the Computer', () => {
  it('knows which Instance of this Computer is open', () => {
    expect(
      openOf(
        { _tag: 'Status', id: 'ada', plugin: 'todos', instance: 'work' },
        'ada',
      ),
    ).toEqual({ plugin: 'todos', instance: 'work' });
    expect(
      openOf(
        { _tag: 'Status', id: 'mini', plugin: 'todos', instance: 'work' },
        'ada',
      ),
    ).toBeNull();
    expect(openOf({ _tag: 'Computer', id: 'ada' }, 'ada')).toBeNull();
  });

  it('replaces the open Status Page, so history keeps one entry per Computer', () => {
    const model = init({ id: 'ada' }).model as Held['model'];
    const after = (
      updates.InstancePicked as (...given: ReadonlyArray<unknown>) => {
        readonly command?: { readonly name: string; readonly args: unknown };
      }
    )(
      { _tag: 'InstancePicked', plugin: 'todos', instance: 'default' },
      heldOf(model, savedWith(['default'])),
    );
    expect(after.command).toMatchObject({
      name: 'replace',
      args: {
        route: {
          _tag: 'Status',
          id: 'ada',
          plugin: 'todos',
          instance: 'default',
        },
      },
    });
  });
});
