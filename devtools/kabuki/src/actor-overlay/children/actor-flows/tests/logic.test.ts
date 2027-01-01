import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import type {
  FlowReport,
  ListedFlows,
} from '../../../../server/rpc/session/contract/index.ts';
import { Flows } from '../index.ts';
import {
  changedRows,
  choices,
  flowName,
  flowRows,
  flowSaid,
  nextFlow,
  partRows,
  placeInList,
} from '../shared/index.ts';

const NOTES = 'the notes';
const WRITING = 'a note';
const DRAFT = 'a draft';

const nothing = {
  about: null,
  needs: [],
  gives: [],
  ends: [],
  unless: [],
  do: [],
};

const LISTED = {
  flows: [
    {
      id: 'notes',
      kind: 'group' as const,
      name: 'Notes',
      depth: 0,
      parent: null,
      story: [],
    },
    ...['saves', 'drops'].map((id) => ({
      id: `notes/${id}`,
      kind: 'flow' as const,
      name: id,
      depth: 1,
      parent: 'notes',
      story: ['opens', 'writes', id],
    })),
    {
      id: 'notes/page',
      kind: 'states' as const,
      name: 'The page',
      depth: 1,
      parent: 'notes',
      story: ['opens', 'writes', 'saves'],
      states: [
        { id: 'empty', name: 'Empty', about: null, step: 0 },
        { id: 'saved', name: 'Saved', about: null, step: 2 },
      ],
      of: [{ by: 'role' as const, value: 'article' }],
    },
  ],
  openings: [
    {
      id: 'opens',
      name: 'Opens',
      starts: 'no notes',
      at: NOTES,
      gives: [],
      do: [],
    },
  ],
  steps: [
    {
      ...nothing,
      id: 'writes',
      name: 'Writes',
      from: NOTES,
      to: WRITING,
      gives: [DRAFT],
      do: ['Taps “New”', 'Waits for “Saved”'],
    },
    {
      ...nothing,
      id: 'saves',
      name: 'Saves',
      from: WRITING,
      to: NOTES,
      gives: ['a note'],
      ends: [DRAFT],
    },
    { ...nothing, id: 'drops', name: 'Drops', from: WRITING, to: NOTES },
  ],
};

const STORY = ['opens', 'writes', 'saves'];

const report = (failedAt: number | null = null): FlowReport => ({
  ok: failedAt === null,
  steps: STORY.map((id, step) => ({
    id,
    name: id,
    ok: failedAt === null || step < failedAt,
    from: failedAt === null || step <= failedAt ? step * 2 : null,
    to: failedAt === null || step <= failedAt ? step * 2 + 2 : null,
  })),
  failure:
    failedAt === null ? null : { step: failedAt, act: 0, reason: 'no room' },
});

const at = (step: number, act: number | null = null) =>
  ({ _tag: 'Reached', at: { step, act, at: step } }) as const;

const story = (
  tell: (s: Steps<typeof Flows>) => void,
  listed: ListedFlows = LISTED,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Flows), (s) => {
        s.resolve('listed', { _tag: 'FlowsListed', listed });
        tell(s);
      }),
    ),
  );

const seen = (s: Steps<typeof Flows>) => ({ ...s.current, data: {} });

const add = (s: Steps<typeof Flows>, ...ids: ReadonlyArray<string>) =>
  ids.reduce((so, id) => so.send({ _tag: 'Added', id }), s);

const offered = (s: Steps<typeof Flows>) =>
  choices(seen(s)).flatMap((group) => group.choices.map(({ id }) => id));

const marks = (s: Steps<typeof Flows>) =>
  partRows(seen(s)).map(({ mark }) => mark);

const playing = (s: Steps<typeof Flows>) =>
  s.running
    .map(({ name }) => name)
    .filter((name) => !['sound', 'notes', 'listed', 'keepSeen'].includes(name));

const marked = (at: number, done = at) =>
  ({
    _tag: 'Marked',
    mark: {
      _tag: 'Playing',
      at,
      total: 3,
      done: done / 3,
      isPreparing: false,
    },
  }) as const;

const preparing = (at: number) =>
  ({
    _tag: 'Marked',
    mark: { ...marked(at).mark, isPreparing: true },
  }) as const;

const started = { _tag: 'Started' } as const;

const ended = (isOk: boolean) =>
  ({ _tag: 'Marked', mark: { _tag: 'Ended', isOk } }) as const;

const plays = (s: Steps<typeof Flows>, id = 'notes/saves') =>
  s
    .send({ _tag: 'PickPlayed', id })
    .emitted(preparing(0))
    .emitted(started)
    .expectRunning('story');

const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

describe('Sounds', () => {
  it('are off until turned on, and as they were kept once known', () =>
    story((s) => {
      expect(s.model.hasSound).toBe(false);
      s.send({ _tag: 'SoundTurned', isOn: true });
      expect(s.model.hasSound).toBe(true);
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'keepSound',
        args: { isOn: true },
      });
      s.resolve('keepSound', undefined).send({
        _tag: 'SoundKnown',
        isOn: false,
      });
      expect(s.model.hasSound).toBe(false);
    }));
});

describe('Putting a flow together', () => {
  it('goes on only with what may happen there', () =>
    story((s) => {
      add(s, 'writes');
      expect(s.model.story).toEqual([]);
      add(s, 'opens');
      expect(offered(s)).toEqual(['writes']);
      add(s, 'saves', 'writes');
      expect(s.model.story).toEqual(['opens', 'writes']);
      expect(offered(s)).toEqual(['saves', 'drops']);
      add(s, 'drops');
      expect(offered(s)).toEqual([]);
    }));

  it('is named for the ready flow with the same steps, and is new otherwise', () =>
    story((s) => {
      expect(flowName(seen(add(s, 'opens', 'writes')))).toBe('New flow');
      expect(choices(seen(s)).map(({ name }) => name)).toEqual(['Notes']);
      expect(flowName(seen(add(s, 'saves')))).toBe('saves');
    }));
});

describe('Adding a step', () => {
  const many = {
    ...LISTED,
    flows: LISTED.flows.map((one) =>
      one.id === 'notes/drops'
        ? { ...one, story: ['opens', ...Array.from('abcdefg')] }
        : one,
    ),
    steps: Array.from('abcdefg', (id) => ({
      ...nothing,
      id,
      name: id,
      from: NOTES,
      to: NOTES,
    })),
  };

  it('folds the groups away when there is more than one can take in at once', () =>
    story((s) => {
      add(s, 'opens');
      const [group] = choices(seen(s));
      expect(group).toMatchObject({ name: 'Notes', isOpen: false });
      s.send({ _tag: 'Folded', id: group!.id, isOpen: true });
      expect(choices(seen(s))[0]?.isOpen).toBe(true);
    }, many));
});

const noted = {
  _tag: 'NotesRead',
  notes: {
    flagged: { at: 7, flows: ['notes/saves', 'notes/drops', 'notes/gone'] },
    tested: { 'notes/saves': null, 'notes/drops': 'no room' },
  },
  seen: ['notes/saves'],
} as const;

const unfolds = (s: Steps<typeof Flows>, ...ids: ReadonlyArray<string>) =>
  ids.forEach((id) => s.send({ _tag: 'Folded', id, isOpen: true }));

describe('The list', () => {
  it('starts folded, the changed ones too, and each opens by itself', () =>
    story((s) => {
      s.resolve('notes', noted);
      const ids = () =>
        [...changedRows(seen(s)), ...flowRows(seen(s))].map(({ id }) => id);
      expect(ids()).toEqual(['changed:', 'notes']);
      unfolds(s, 'changed:');
      expect(ids()).toEqual(['changed:', 'changed:notes', 'notes']);
      unfolds(s, 'changed:notes');
      expect(ids()).toEqual([
        'changed:',
        'changed:notes',
        'changed:notes/saves',
        'changed:notes/drops',
        'notes',
      ]);
    }));
});

describe('What an agent changed', () => {
  it('says how each went, and how many are left to check', () =>
    story((s) => {
      expect(changedRows(seen(s))).toEqual([]);
      s.resolve('notes', noted);
      unfolds(s, 'changed:', 'changed:notes');
      expect(changedRows(seen(s))).toMatchObject([
        { count: 1, mark: 'Failed', isSeen: false },
        { count: 1, mark: 'Failed', isSeen: false },
        { why: null, mark: 'Passed', isSeen: true },
        { why: 'no room', mark: 'Failed', isSeen: false },
      ]);
    }));

  it('keeps each tick, and takes it back', () =>
    story((s) => {
      s.resolve('notes', noted)
        .send({ _tag: 'Ticked', id: 'changed:notes/drops', isSeen: true })
        .expectRunning('keepSeen')
        .send({ _tag: 'Ticked', id: 'notes/saves', isSeen: false });
      expect(s.model.seen).toEqual(['notes/drops']);
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'keepSeen',
        args: { flaggedAt: 7, flows: ['notes/drops'] },
      });
      s.expectRunning('keepSeen');
    }));

  it('ticks one off once it was watched and passed, never at Instant', () =>
    story((s) => {
      s.resolve('notes', { ...noted, seen: [] });
      s.send({ _tag: 'SpeedPicked', speed: 'instant' });
      plays(s).send({ _tag: 'Ended', report: report() }).emitted(ended(true));
      expect(s.model.seen).toEqual([]);
      s.send({ _tag: 'SpeedPicked', speed: 1 })
        .send({ _tag: 'Left' })
        .send({ _tag: 'PickPlayed', id: 'notes/saves' })
        .emitted(preparing(0))
        .emitted(started)
        .send({ _tag: 'Ended', report: report() })
        .emitted(ended(true))
        .expectRunning('keepSeen');
      expect(s.model.seen).toEqual(['notes/saves']);
    }));
});

describe('One after another', () => {
  it('begins with the first not ticked off, and goes on to the last by itself', () =>
    story((s) => {
      s.resolve('notes', { ...noted, seen: [] });
      plays(s, 'changed:');
      expect(s.model.flow).toBe('notes/saves');
      expect(placeInList(seen(s))).toBe('1 of 2');
      s.send({ _tag: 'Ended', report: report() })
        .emitted(ended(true))
        .expectRunning('keepSeen')
        .resolve('rest', { _tag: 'Rested' })
        .emitted(preparing(0))
        .expectRunning('story');
      expect(s.model.flow).toBe('notes/drops');
      expect(nextFlow(seen(s))).toBeNull();
      s.send({ _tag: 'Ended', report: report() })
        .emitted(ended(true))
        .expectRunning('keepSeen');
      expect(playing(s)).toEqual([]);
      s.send({ _tag: 'Left' })
        .send({ _tag: 'Ticked', id: 'notes/drops', isSeen: false })
        .expectRunning('keepSeen');
      plays(s, 'changed:');
      expect(s.model.flow).toBe('notes/drops');
    }));

  it('stops at one that fails, and by itself goes on only when asked', () =>
    story((s) => {
      plays(s, 'notes')
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(ended(false));
      expect(playing(s)).toEqual([]);
      s.send({ _tag: 'Left' });
      plays(s).send({ _tag: 'Ended', report: report() }).emitted(ended(true));
      expect(playing(s)).toEqual([]);
      s.send({ _tag: 'AutoplayTurned', isOn: true });
      expect(playing(s)).toEqual(['rest']);
      s.send({ _tag: 'AutoplayTurned', isOn: false });
      expect(playing(s)).toEqual([]);
    }));

  it('goes to the next at once when told to, also while one plays', () =>
    story((s) => {
      plays(s)
        .send({ _tag: 'NextPlayed' })
        .emitted(preparing(0))
        .emitted(started)
        .expectRunning('story');
      expect(s.model.flow).toBe('notes/drops');
      s.send({ _tag: 'NextPlayed' });
      expect(s.model.flow).toBe('notes/drops');
    }));
});

describe('Playing', () => {
  it('leaves for the list from a flow that plays, and picks the next', () =>
    story((s) => {
      plays(s).send({ _tag: 'Left' }).emitted(unmarked);
      expect(s.model.story).toEqual([]);
      expect(s.state).toEqual({ _tag: 'Idle' });
      plays(s);
    }));

  it('opens a flow without playing it, and shows how it last went', () =>
    story((s) => {
      s.send({ _tag: 'FlowOpened', id: 'notes/saves' });
      expect(s.state).toEqual({ _tag: 'Idle' });
      expect(marks(s)).toEqual(['None', 'None', 'None']);
      s.send({ _tag: 'Played' })
        .emitted(preparing(0))
        .emitted(started)
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(ended(false))
        .send({ _tag: 'Left' })
        .send({ _tag: 'FlowOpened', id: 'notes/saves' });
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
    }));

  it('marks the step it is at, and says how long it took', () =>
    story((s) => {
      plays(s).send(at(1, 1)).emitted(marked(1, 1.5));
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      expect(flowSaid(seen(s))).toBe('Step 2 of 3');
      s.send({ _tag: 'Ended', report: report() }).emitted(ended(true));
      expect(marks(s)).toEqual(['Done', 'Done', 'Done']);
      expect(flowSaid(seen(s))).toBe('Passed · 6 s');
    }));

  it('says its first step until it is there, also when paused before it', () =>
    story((s) => {
      plays(s);
      expect(flowSaid(seen(s))).toBe('Step 1 of 3');
      s.send({
        _tag: 'Reached',
        at: { step: 0, act: null, at: 0, isSettingUp: true },
      })
        .emitted(preparing(0))
        .send({ _tag: 'Paused' });
      expect(flowSaid(seen(s))).toBe('Step 1 of 3');
      expect(s.state).toMatchObject({ isPaused: true });
      s.send({ _tag: 'Resumed' }).emitted(started);
      s.send(at(1, 0)).emitted(marked(1));
      expect(flowSaid(seen(s))).toBe('Step 2 of 3');
    }));

  it('shows the step that failed, and says why', () =>
    story((s) => {
      plays(s)
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(ended(false));
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
      expect(partRows(seen(s))[1]?.why).toBe('no room');
    }));

  it('says why it could not play', () =>
    story((s) => {
      plays(s).send({ _tag: 'Refused', why: 'gone' }).emitted(ended(false));
      expect(partRows(seen(s))[0]).toMatchObject({
        mark: 'Failed',
        why: 'gone',
      });
    }));

  const goesTo = (to: number) => ({ _tag: 'Sought', to }) as const;

  it('goes to any step and plays on from there, while it plays and once it ended', () =>
    story((s) => {
      plays(s)
        .send(at(2))
        .emitted(marked(2))
        .send(goesTo(1))
        .emitted(preparing(1))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 1, at: null, isPaused: false });
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      s.expectRunning('story')
        .send({ _tag: 'Ended', report: report() })
        .emitted(ended(true))
        .send(goesTo(7));
      expect(s.state).toEqual({ _tag: 'Idle' });
      s.send(goesTo(2))
        .emitted(preparing(2))
        .emitted(started)
        .expectRunning('story');
      expect(marks(s)).toEqual(['Done', 'Done', 'Now']);
    }));

  it('stays paused at the step it goes to, also when paused on the way there', () =>
    story((s) => {
      plays(s)
        .send(at(1))
        .emitted(marked(1, 2))
        .send({ _tag: 'Paused' })
        .resolve('setSpeed', undefined)
        .send(goesTo(2))
        .emitted(preparing(2))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 2, isPaused: true });
      s.send({ _tag: 'Resumed' }).emitted(started).send({ _tag: 'Paused' });
      expect(playing(s)).toEqual(['story']);
      expect(s.state).toMatchObject({ from: 2, at: null, isPaused: true });
    }));

  it('stands still when paused, and goes on at the speed picked', () =>
    story((s) => {
      plays(s)
        .send(at(1))
        .emitted(marked(1, 2))
        .send({ _tag: 'Paused' })
        .resolve('setSpeed', undefined)
        .send({ _tag: 'SpeedPicked', speed: 3 })
        .send({ _tag: 'SpeedPicked', speed: 'instant' });
      expect(playing(s)).toEqual(['story']);
      s.send({ _tag: 'Resumed' }).emitted(started);
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'setSpeed',
        args: { speed: 3 },
      });
      s.expectRunning('setSpeed');
    }));
});

describe('The states of a component', () => {
  const PAGE = 'notes/page';

  const isIn = (at: number, done: number, isPreparing = false) =>
    ({
      _tag: 'Marked',
      mark: { _tag: 'Playing', at, total: 2, done: done / 2, isPreparing },
    }) as const;

  const still = (step: number) =>
    ({
      _tag: 'Reached',
      at: { step, act: null, at: step, isStill: true },
    }) as const;

  const picks = (s: Steps<typeof Flows>, to: number) =>
    s
      .send({ _tag: 'FlowOpened', id: PAGE })
      .send({ _tag: 'Sought', to })
      .emitted(isIn(to, to, true))
      .expectRunning('story');

  it('have a tab of their own, unfolded, apart from the flows', () =>
    story((s) => {
      const names = () => flowRows(seen(s)).map(({ name }) => name);
      expect(names()).toEqual(['Notes']);
      s.send({ _tag: 'TabPicked', tab: 'states' });
      expect(names()).toEqual(['Notes', 'The page']);
      s.send({ _tag: 'TabPicked', tab: 'flows' });
      unfolds(s, 'notes');
      expect(names()).toEqual(['Notes', 'saves', 'drops']);
    }));

  it('are each played when picked, and the card never makes way for the app alone', () =>
    story((s) => {
      picks(s, 1);
      expect(s.state).toMatchObject({ from: 1, stops: [2] });
      expect(marks(s)).toEqual(['Done', 'Now']);
      s.send({ _tag: 'Sought', to: 0 }).emitted(isIn(0, 0, true));
      expect(s.state).toMatchObject({ from: 0, stops: [0, 2] });
      s.expectRunning('story');
    }));

  it('go on to the next when told to, and play the last change again', () =>
    story((s) => {
      picks(s, 0)
        .send(still(0))
        .emitted(isIn(0, 1))
        .send({ _tag: 'NextPlayed' })
        .emitted(isIn(1, 1));
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'setSpeed',
        args: { speed: 1 },
      });
      expect(flowSaid(seen(s))).toBe('2 of 2');
      s.resolve('setSpeed', undefined).send(still(2)).emitted(isIn(1, 2));
      expect(flowSaid(seen(s))).toBe('2 of 2');
      s.send({ _tag: 'Played' }).emitted(isIn(1, 1, true));
      expect(s.state).toMatchObject({ from: 1, stops: [2] });
      s.send({ _tag: 'Stopped' }).emitted(unmarked);
      expect(s.model.flow).toBe(PAGE);
    }));

  it('play at the speed picked, which never wakes one that stands still', () =>
    story((s) => {
      picks(s, 0);
      const { run } = s.state as { run: number };
      s.send({ _tag: 'SpeedPicked', speed: 2 }).emitted(isIn(0, 0, true));
      expect(s.state).toMatchObject({ run: 1 - run, from: 0, stops: [0, 2] });
      s.send(still(0))
        .emitted(isIn(0, 1))
        .send({ _tag: 'SpeedPicked', speed: 0.5 });
      expect(s.running.map(({ name }) => name)).not.toContain('setSpeed');
      s.send({ _tag: 'NextPlayed' }).emitted(isIn(1, 1));
      const sets = (speed: number) =>
        expect(s.running).toContainEqual({
          kind: 'command',
          name: 'setSpeed',
          args: { speed },
        });
      sets(0.5);
      s.resolve('setSpeed', undefined).send({ _tag: 'SpeedPicked', speed: 3 });
      sets(3);
      s.resolve('setSpeed', undefined);
    }));

  it('are not ticked off when only the last was looked at', () =>
    story((s) => {
      s.resolve('notes', {
        ...noted,
        notes: { flagged: { at: 7, flows: [PAGE] }, tested: {} },
        seen: [],
      });
      picks(s, 1).send(still(2)).emitted(isIn(1, 2));
      expect(s.model.seen).toEqual([]);
      s.send({ _tag: 'Sought', to: 0 })
        .emitted(isIn(0, 0, true))
        .send(still(0))
        .emitted(isIn(0, 1))
        .expectRunning('keepSeen');
      expect(s.model.seen).toEqual([PAGE]);
    }));

  it('go through them all by themselves, and then are ticked off', () =>
    story((s) => {
      s.resolve('notes', {
        ...noted,
        notes: { flagged: { at: 7, flows: [PAGE] }, tested: {} },
        seen: [],
      })
        .send({ _tag: 'PickPlayed', id: PAGE })
        .emitted(isIn(0, 0, true))
        .send(still(0))
        .emitted(isIn(0, 1))
        .resolve('rest', { _tag: 'Rested' })
        .emitted(isIn(1, 1))
        .resolve('setSpeed', undefined);
      expect(s.model.seen).toEqual([]);
      s.send(still(2)).emitted(isIn(1, 2)).expectRunning('keepSeen');
      expect(s.model.seen).toEqual([PAGE]);
      expect(playing(s)).toEqual(['story']);
    }));
});

describe('its rules', () => {
  it('never plays two things at once, nor a story that cannot happen', () => {
    expect(
      Story.explore(
        Flows,
        {},
        {
          messages: [
            ...['opens', ...LISTED.steps.map(({ id }) => id)].map(
              (id) => ({ _tag: 'Added', id }) as const,
            ),
            { _tag: 'Sought', to: 1 },
            { _tag: 'Paused' },
            { _tag: 'Resumed' },
            { _tag: 'AddingTurned', isAdding: true },
            { _tag: 'Left' },
            { _tag: 'FlowsListed', listed: LISTED },
            { _tag: 'FlowOpened', id: 'notes/saves' },
            { _tag: 'Played' },
            { _tag: 'Ended', report: report() },
            { _tag: 'Refused', why: 'gone' },
            { _tag: 'PickPlayed', id: 'notes' },
            { _tag: 'NextPlayed' },
            { _tag: 'Rested' },
            { _tag: 'AutoplayTurned', isOn: false },
          ],
          invariant: ({ running, model }) =>
            running.filter(({ name }) => name === 'story' || name === 'rest')
              .length <= 1 &&
            (model.story.length === 0 ||
              model.listed?.openings.some(({ id }) => id === model.story[0]) ===
                true),
          depth: 30,
        },
      ).closed,
    ).toBe(true);
  });

  it('rests only in a state it stands still in, never closed as each change is one more Command', () => {
    expect(() =>
      Story.explore(
        Flows,
        {},
        {
          messages: [
            { _tag: 'FlowsListed', listed: LISTED },
            { _tag: 'TabPicked', tab: 'states' },
            { _tag: 'PickPlayed', id: 'notes/page' },
            { _tag: 'Sought', to: 1 },
            { _tag: 'Played' },
            { _tag: 'NextPlayed' },
            { _tag: 'Rested' },
            { _tag: 'Paused' },
            { _tag: 'Resumed' },
            { _tag: 'SpeedPicked', speed: 2 },
            { _tag: 'AutoplayTurned', isOn: false },
            { _tag: 'Stopped' },
            { _tag: 'Left' },
            { _tag: 'Refused', why: 'gone' },
            {
              _tag: 'Reached',
              at: { step: 0, act: null, at: 0, isStill: true },
            },
            {
              _tag: 'Reached',
              at: { step: 2, act: null, at: 2, isStill: true },
            },
          ],
          invariant: ({ running, state }) =>
            running.every(({ name }) => name !== 'rest') ||
            (state._tag === 'Playing' && state.at?.isStill === true),
          depth: 7,
        },
      ),
    ).not.toThrow();
  });
});
