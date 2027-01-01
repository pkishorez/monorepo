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
  beside,
  changed,
  choices,
  flowName,
  flowRows,
  flowSaid,
  isStrip,
  partRows,
  runSaid,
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

const MOUNTED = { props: { isCard: true } };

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
      Effect.map(Story.make(Flows, MOUNTED), (s) => {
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
    .filter((name) => !['sound', 'notes', 'listed'].includes(name));

const plays = (s: Steps<typeof Flows>) =>
  s
    .send({ _tag: 'FlowOpened', id: 'notes/saves' })
    .emitted({
      _tag: 'Marked',
      mark: { _tag: 'Playing', at: 0, total: 3, done: 0 },
    })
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

describe('What an agent changed', () => {
  const noted = {
    _tag: 'NotesRead',
    notes: {
      flagged: { at: 7, flows: ['notes/saves', 'notes/drops', 'notes/gone'] },
      tested: { 'notes/saves': null, 'notes/drops': 'no room' },
    },
    seen: ['notes/saves'],
  } as const;

  it('comes first, with how each went and which are ticked off', () =>
    story((s) => {
      expect(changed(seen(s))).toBeNull();
      s.resolve('notes', noted);
      const now = changed(seen(s));
      expect(now?.left).toBe(1);
      expect(now?.groups).toMatchObject([
        {
          name: 'Notes',
          rows: [
            {
              id: 'notes/saves',
              starts: 'Starts with no notes',
              mark: 'Passed',
              isSeen: true,
            },
            {
              id: 'notes/drops',
              mark: 'Failed',
              why: 'no room',
              isSeen: false,
            },
          ],
        },
      ]);
    }));

  it('keeps each tick, and takes it back', () =>
    story((s) => {
      s.resolve('notes', noted)
        .send({ _tag: 'Ticked', id: 'notes/drops', isSeen: true })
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
});

describe('Playing', () => {
  it('leaves for the list from a flow that plays, and picks the next', () =>
    story((s) => {
      plays(s).send({ _tag: 'Left' }).emitted(unmarked);
      expect(s.model.story).toEqual([]);
      expect(s.state).toEqual({ _tag: 'Idle' });
      plays(s);
    }));

  it('marks the step and the act it is at, and says how long it took', () =>
    story((s) => {
      plays(s)
        .send(at(1, 1))
        .emitted({
          _tag: 'Marked',
          mark: { _tag: 'Playing', at: 1, total: 3, done: 1.5 / 3 },
        });
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      expect(partRows(seen(s))[1]?.acts.map(({ mark }) => mark)).toEqual([
        'Done',
        'Now',
      ]);
      s.send({ _tag: 'Ended', report: report() }).emitted(unmarked);
      expect(marks(s)).toEqual(['Done', 'Done', 'Done']);
      expect(flowSaid(seen(s))).toBe('Passed · 6 s');
      s.send({ _tag: 'Stopped' });
      expect(marks(s)).toEqual(['None', 'None', 'None']);
    }));

  it('is small each time it plays, and stays as it was when it goes to a step', () =>
    story((s) => {
      plays(s);
      expect(isStrip(seen(s))).toBe(true);
      s.send({ _tag: 'Spread', isSpread: true })
        .send(goesTo(1))
        .emitted(marked(1));
      expect(isStrip(seen(s))).toBe(false);
      s.send({ _tag: 'Refused', why: 'gone' })
        .emitted(unmarked)
        .send({ _tag: 'Played' })
        .emitted(marked(0));
      expect(isStrip(seen(s))).toBe(true);
    }));

  it('shows the step that failed, and says why', () =>
    story((s) => {
      plays(s)
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(unmarked);
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
      expect(partRows(seen(s))[1]).toMatchObject({
        why: 'no room',
        acts: [{ mark: 'Failed' }, { mark: 'None' }],
      });
      expect(beside(seen(s))).toEqual({ back: 0, next: 2 });
    }));

  it('says why it could not play', () =>
    story((s) => {
      plays(s).send({ _tag: 'Refused', why: 'gone' }).emitted(unmarked);
      expect(partRows(seen(s))[0]).toMatchObject({
        mark: 'Failed',
        why: 'gone',
      });
    }));

  const marked = (at: number, done = at) =>
    ({
      _tag: 'Marked',
      mark: { _tag: 'Playing', at, total: 3, done: done / 3 },
    }) as const;

  const goesTo = (to: number) => ({ _tag: 'Sought', to }) as const;

  it('goes to any step and plays on from there, while it plays and once it ended', () =>
    story((s) => {
      plays(s)
        .send(at(2))
        .emitted(marked(2))
        .send(goesTo(1))
        .emitted(marked(1));
      expect(s.state).toMatchObject({ from: 1, at: null, isPaused: false });
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      expect(beside(seen(s))).toEqual({ back: 0, next: 2 });
      s.expectRunning('story')
        .send({ _tag: 'Ended', report: report() })
        .emitted(unmarked)
        .send(goesTo(7));
      expect(s.state).toEqual({ _tag: 'Idle' });
      expect(beside(seen(s))).toEqual({ back: 2, next: null });
      s.send(goesTo(2)).emitted(marked(2)).expectRunning('story');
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
        .emitted(marked(2));
      expect(s.state).toMatchObject({ from: 2, isPaused: true });
      s.send({ _tag: 'Resumed' }).send({ _tag: 'Paused' });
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
      s.send({ _tag: 'Resumed' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'setSpeed',
        args: { speed: 3 },
      });
      s.expectRunning('setSpeed');
    }));
});

describe('Running several', () => {
  const checked = (id: string, failedAt: number | null = null) =>
    ({ _tag: 'Checked', id, report: report(failedAt) }) as const;

  it('plays every flow of a group in order, and marks each and the group', () =>
    story((s) => {
      s.send({ _tag: 'GroupPlayed', id: 'notes' });
      s.resolve('check', checked('notes/saves'));
      expect(runSaid(seen(s))).toBe('2 of 2');
      s.resolve('check', checked('notes/drops', 1));
      expect(runSaid(seen(s))).toBe('1 failed, 1 passed');
      expect(flowRows(seen(s)).map(({ id, mark }) => [id, mark])).toEqual([
        ['notes', 'Failed'],
        ['notes/saves', 'Passed'],
        ['notes/drops', 'Failed'],
      ]);
      s.send({ _tag: 'FlowOpened', id: 'notes/drops' });
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
      expect(isStrip(seen(s))).toBe(false);
      s.send({ _tag: 'Left' });
      plays(s);
    }));

  it('checks no more after the one it is at, once stopped', () =>
    story((s) => {
      s.send({ _tag: 'GroupPlayed', id: null })
        .send({ _tag: 'Stopped' })
        .resolve('check', checked('notes/saves'));
      expect(s.state).toEqual({ _tag: 'Idle' });
    }));
});

describe('its rules', () => {
  it('never plays two things at once, nor a story that cannot happen', () => {
    expect(
      Story.explore(Flows, MOUNTED, {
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
          { _tag: 'Stopped' },
          { _tag: 'Ended', report: report() },
          { _tag: 'Refused', why: 'gone' },
          { _tag: 'GroupPlayed', id: 'notes' },
        ],
        commands: {
          check: [
            { _tag: 'Checked', id: 'notes/saves', report: report() },
            { _tag: 'Checked', id: 'notes/drops', report: report() },
          ],
        },
        invariant: ({ running, model }) =>
          running.filter(({ name }) => name === 'story' || name === 'check')
            .length <= 1 &&
          (model.story.length === 0 ||
            model.listed?.openings.some(({ id }) => id === model.story[0]) ===
              true),
        depth: 30,
      }).closed,
    ).toBe(true);
  });
});
