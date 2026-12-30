import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import type { Branch } from '../../../../../../services/kabuki-session/contract/index.ts';
import { Actors } from '../index.ts';
import { canPick, rowsOf } from '../shared/index.ts';

const branch = (address: string, given: Partial<Branch> = {}): Branch => ({
  address,
  actor: address.split('/').at(-1)!,
  slot: null,
  state: 'Open',
  states: 2,
  busy: false,
  drawn: true,
  actions: { can: 1, all: 1 },
  children: [],
  ...given,
});

const NOTE = branch('Notes/note', { actor: 'Note', slot: 'note' });

const ROOT = branch('Notes', { children: [NOTE] });

const mounted = { props: { wide: 'page', awake: true } } as const;

const story = (play: (s: Steps<typeof Actors>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Actors, mounted), play)),
  );

const heard = (s: Steps<typeof Actors>, root: Branch = ROOT) =>
  s.resolve('outline', { _tag: 'Heard', root });

describe('Browsing', () => {
  it('hears the tree and lists every Actor in it', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Browsing' });
      s.expectRunning('outline');
      heard(s);
      expect(
        rowsOf({ ...s.current, data: {} }).map(({ name }) => name),
      ).toEqual(['Notes', 'Note']);
    }));

  it('can pick on the page unless no Actor is drawn, as in a program', () =>
    story((s) => {
      heard(s);
      expect(canPick({ ...s.current, data: {} })).toBe(true);
      heard(
        s,
        branch('Launcher', {
          drawn: false,
          children: [branch('Launcher/server', { drawn: false })],
        }),
      );
      expect(canPick({ ...s.current, data: {} })).toBe(false);
    }));

  it('opens one Actor in full, and closes it', () =>
    story((s) => {
      heard(s).send({ _tag: 'Opened', address: 'Notes/note' });
      expect(s.children.instance?.props).toEqual({
        address: 'Notes/note',
        wide: 'page',
      });
      s.send({ _tag: 'Closed' });
      expect(s.children.instance).toBeUndefined();
    }));

  it('draws a box around one Actor on the page, until it is cleared or gone', () =>
    story((s) => {
      heard(s).send({ _tag: 'Located', address: 'Notes/note' });
      s.emitted({ _tag: 'Located' }).expectRunning('mark', 'Notes/note');
      heard(s, branch('Notes'));
      expect(s.model.marked).toBeNull();
      s.send({ _tag: 'Located', address: 'Notes' }).emitted({
        _tag: 'Located',
      });
      s.send({ _tag: 'Cleared' });
      expect(s.model.marked).toBeNull();
    }));
});

describe('Picking', () => {
  it('waits for a tap on the page, then opens what was tapped', () =>
    story((s) => {
      heard(s).send({ _tag: 'PickStarted' }).emitted({ _tag: 'Picking' });
      expect(s.state).toEqual({ _tag: 'Picking' });
      s.expectRunning('pick');
      s.resolve('pick', { _tag: 'Picked', address: 'Notes/note' });
      s.emitted({ _tag: 'Picked' });
      expect(s.state).toEqual({ _tag: 'Browsing' });
      expect(s.model.at).toBe('Notes/note');
    }));

  it('keeps what was open when nothing is picked', () =>
    story((s) => {
      heard(s).send({ _tag: 'Opened', address: 'Notes' });
      s.send({ _tag: 'PickStarted' }).emitted({ _tag: 'Picking' });
      s.resolve('pick', { _tag: 'Picked', address: null });
      s.emitted({ _tag: 'Picked' });
      expect(s.model.at).toBe('Notes');
    }));

  it('stops picking and clears its box once DevTools closes', () =>
    story((s) => {
      heard(s).send({ _tag: 'Located', address: 'Notes' }).emitted({
        _tag: 'Located',
      });
      s.send({ _tag: 'PickStarted' }).emitted({ _tag: 'Picking' });
      s.props({ wide: 'page', awake: false }).resolve('sleep', {
        _tag: 'FellAsleep',
      });
      expect(s.state).toEqual({ _tag: 'Browsing' });
      expect(s.model.marked).toBeNull();
    }));

  it('stops picking when asked', () =>
    story((s) => {
      heard(s).send({ _tag: 'PickStarted' }).emitted({ _tag: 'Picking' });
      s.send({ _tag: 'PickStopped' }).emitted({ _tag: 'Picked' });
      expect(s.state).toEqual({ _tag: 'Browsing' });
    }));
});

const workers = {
  outline: [
    { _tag: 'Heard', root: ROOT },
    { _tag: 'Heard', root: branch('Notes') },
  ],
  pick: [
    { _tag: 'Picked', address: 'Notes/note' },
    { _tag: 'Picked', address: null },
  ],
} as const;

describe('its rules', () => {
  it('draws a box exactly while one is marked', () =>
    Effect.runPromise(
      Story.check(Actors, mounted, {
        workers,
        invariant: ({ model, running }) =>
          running.some(({ name }) => name === 'mark') ===
          (model.marked !== null),
        runs: 200,
      }),
    ));

  it('picks only while Picking, in every Story', () => {
    expect(
      Story.explore(Actors, mounted, {
        messages: [
          { _tag: 'PickStarted' },
          { _tag: 'PickStopped' },
          { _tag: 'Opened', address: 'Notes/note' },
          { _tag: 'Closed' },
        ],
        workers,
        invariant: ({ state, running }) =>
          running.some(({ name }) => name === 'pick') ===
          (state._tag === 'Picking'),
        depth: 10,
      }).closed,
    ).toBe(true);
  });
});
