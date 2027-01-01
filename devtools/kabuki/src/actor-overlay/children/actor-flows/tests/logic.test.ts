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
  currentLine,
  flowName,
  flowRows,
  flowSaid,
  nextFlow,
  partRows,
  placeAfter,
  placeBefore,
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
      story: ['page/empty', 'page/typed', 'page/saved'],
      states: ['Empty', 'Typed', 'Saved'],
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
      do: ['Waits for “New”', 'Taps “New”', 'Waits for “Saved”', 'Types “tea”'],
      waits: [0, 2],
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

const marked = (at: number, done = at, isLocked = true) =>
  ({
    _tag: 'Marked',
    mark: {
      _tag: 'Playing',
      at,
      total: 3,
      done: done / 3,
      isLocked,
    },
  }) as const;

const shown = (at: number, done = at) => marked(at, done, false);

const started = { _tag: 'Started' } as const;

const ended = (isOk: boolean) =>
  ({ _tag: 'Marked', mark: { _tag: 'Ended', isOk } }) as const;

const plays = (s: Steps<typeof Flows>, id = 'notes/saves') =>
  s
    .send({ _tag: 'PickPlayed', id })
    .emitted(marked(0))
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

it('stops where it is, and stays open to play again', () =>
  story((s) => {
    plays(s).send({ _tag: 'Stopped' }).emitted(unmarked);
    expect(playing(s)).toEqual([]);
    expect(s.state).toEqual({ _tag: 'Idle' });
    expect(s.model).toMatchObject({ flow: 'notes/saves', report: null });
  }));

describe('The happy path alone', () => {
  const happy = {
    ...LISTED,
    flows: LISTED.flows.map((one) =>
      one.id === 'notes/drops' ? { ...one, isHappy: true } : one,
    ),
  };

  it('is listed unfolded, counted and played, and the rest is left out', () =>
    story((s) => {
      s.resolve('notes', noted).send({ _tag: 'HappyTurned', isOn: true });
      expect(flowRows(seen(s))).toMatchObject([
        { id: 'notes', count: 1 },
        { id: 'notes/drops' },
      ]);
      expect(changedRows(seen(s))).toMatchObject([{ id: 'changed:' }]);
      plays(s, 'notes');
      expect(s.model.flow).toBe('notes/drops');
      expect(nextFlow(seen(s))).toBeNull();
    }, happy));

  it('leaves the states of components as they are', () =>
    story((s) => {
      s.send({ _tag: 'HappyTurned', isOn: true }).send({
        _tag: 'TabPicked',
        tab: 'states',
      });
      expect(flowRows(seen(s)).map(({ id }) => id)).toEqual([
        'notes',
        'notes/page',
      ]);
    }, happy));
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
        .emitted(marked(0))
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
        .emitted(marked(0))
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
        .emitted(marked(0))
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
        .emitted(marked(0))
        .emitted(started)
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(ended(false))
        .send({ _tag: 'Left' })
        .send({ _tag: 'FlowOpened', id: 'notes/saves' });
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
    }));

  it('marks the step it is at, and says how long it took', () =>
    story((s) => {
      plays(s).send(at(1, 2)).emitted(marked(1, 1.5));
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
        .emitted(marked(0))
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
        .emitted(marked(1))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 1, at: null, isPaused: false });
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      s.expectRunning('story')
        .send({ _tag: 'Ended', report: report() })
        .emitted(ended(true))
        .send(goesTo(7));
      expect(s.state).toEqual({ _tag: 'Idle' });
      s.send(goesTo(2))
        .emitted(marked(2))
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
        .emitted(marked(2))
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

describe('The small player', () => {
  const ticks = (step: number) =>
    ({
      _tag: 'Reached',
      at: { step, act: null, at: step, isDone: true },
    }) as const;

  const line = (s: Steps<typeof Flows>) => currentLine(seen(s));

  it('says the step it is at, ticks it as it ends, then says the next, and how it all went', () =>
    story((s) => {
      plays(s).send(at(1, 2)).emitted(marked(1, 1.5));
      expect(line(s)).toMatchObject({
        text: 'Writes',
        mark: 'Now',
        share: 0.5,
      });
      s.send(ticks(1)).emitted(marked(1, 2));
      expect(line(s)).toMatchObject({ text: 'Writes', mark: 'Done', share: 1 });
      s.send(at(2)).emitted(marked(2));
      expect(line(s)).toMatchObject({ text: 'Saves', mark: 'Now' });
      s.send({ _tag: 'Ended', report: report() }).emitted(ended(true));
      expect(line(s)).toMatchObject({ text: 'All done', mark: 'Done' });
      plays(s)
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(ended(false));
      expect(line(s)).toMatchObject({ text: 'Writes', mark: 'Failed' });
    }));

  it('goes back and forth between the actions to either end, and round and round between states', () =>
    story((s) => {
      const around = () => [placeBefore(seen(s)), placeAfter(seen(s))];
      const [opens, taps, types, saves] = [
        { step: 0, act: 0 },
        { step: 1, act: 0 },
        { step: 1, act: 3 },
        { step: 2, act: 0 },
      ];
      plays(s);
      expect(around()).toEqual([null, taps]);
      s.send(at(1, 2)).emitted(marked(1, 1.5));
      expect(around()).toEqual([opens, types]);
      s.send(at(1, 3)).emitted(marked(1, 1.75));
      expect(around()).toEqual([taps, saves]);
      s.send(at(2)).emitted(marked(2));
      expect(around()).toEqual([types, null]);
      s.send({ _tag: 'Ended', report: report() }).emitted(ended(true));
      expect(placeBefore(seen(s))).toEqual(saves);
      s.send({ _tag: 'PickPlayed', id: 'notes/page' })
        .emitted(shown(0, 1))
        .emitted(started);
      expect(around()).toEqual([
        { step: 2, act: 0 },
        { step: 1, act: 0 },
      ]);
    }));

  const speedSet = (s: Steps<typeof Flows>, args: object) => {
    expect(s.running).toContainEqual({
      kind: 'command',
      name: 'setSpeed',
      args,
    });
    s.resolve('setSpeed', undefined);
  };

  it('goes one action forward and pauses there, one more for each tap', () =>
    story((s) => {
      plays(s).send(at(1, 1)).emitted(marked(1, 1.25));
      s.send({ _tag: 'WentForward' }).emitted(started);
      speedSet(s, { speed: 1, until: { step: 1, act: 3 } });
      s.send({ _tag: 'WentForward' }).emitted(started);
      speedSet(s, { speed: 1, until: { step: 2, act: 0 } });
      s.send({ _tag: 'SpeedPicked', speed: 2 });
      speedSet(s, { speed: 2, until: { step: 2, act: 0 } });
      s.send(at(1, 3)).emitted(marked(1, 1.75));
      expect(s.state).toMatchObject({ isPaused: false });
      s.send(at(2)).emitted(marked(2));
      expect(s.state).toMatchObject({ isPaused: true, until: null });
      s.send({ _tag: 'Resumed' }).emitted(started);
      speedSet(s, { speed: 2 });
      s.expectRunning('story');
    }));

  it('goes one action back and always pauses there, also once it ended', () =>
    story((s) => {
      plays(s).send(at(2)).emitted(marked(2));
      s.send({ _tag: 'WentBack' }).emitted(marked(1)).emitted(started);
      expect(s.state).toMatchObject({ from: 1, fromAct: 3, isPaused: true });
      s.send({ _tag: 'WentBack' }).emitted(marked(1)).emitted(started);
      expect(s.state).toMatchObject({ from: 1, fromAct: 0, isPaused: true });
      s.send({ _tag: 'Ended', report: report() })
        .emitted(ended(true))
        .send({ _tag: 'WentBack' })
        .emitted(marked(2))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 2, fromAct: 0, isPaused: true });
      s.expectRunning('story');
    }));

  it('lists the actions of the step it is at, those of others once unfolded, and plays from any', () =>
    story((s) => {
      const rows = () => partRows(seen(s));
      const acts = () => rows()[1]?.acts.map(({ mark }) => mark);
      plays(s);
      expect(rows().map(({ isOpen }) => isOpen)).toEqual([true, false, false]);
      s.send({ _tag: 'Folded', id: rows()[1]!.id, isOpen: true });
      expect(rows()[1]).toMatchObject({ isOpen: true, count: '2' });
      expect(acts()).toEqual(['None', 'None']);
      s.send({ _tag: 'Sought', to: 1, act: 3 })
        .emitted(marked(1))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 1, fromAct: 3, isPaused: false });
      expect(acts()).toEqual(['Done', 'Now']);
      expect(line(s)).toMatchObject({ act: 'Types “tea”', count: '2 of 2' });
      s.send({ _tag: 'Sought', to: 1, act: 2 });
      expect(s.state).toMatchObject({ fromAct: 3 });
      s.expectRunning('story');
    }));

  it('keeps its list open while it plays on, also into the next flow', () =>
    story((s) => {
      plays(s).send({ _tag: 'ListTurned', isOn: true });
      s.send(at(1)).emitted(marked(1, 2));
      s.send({ _tag: 'NextPlayed' }).emitted(marked(0)).emitted(started);
      expect(s.model.isListed).toBe(true);
      s.expectRunning('story');
    }));
});

describe('The states of a component', () => {
  const PAGE = 'notes/page';

  const isIn = (at: number) => shown(at, at + 1);

  const goes = (to: number) => ({ _tag: 'Sought', to }) as const;

  const sets = (s: Steps<typeof Flows>, speed: number) => {
    expect(s.running).toContainEqual({
      kind: 'command',
      name: 'setSpeed',
      args: { speed },
    });
    s.resolve('setSpeed', undefined);
  };

  const flaggedPage = {
    ...noted,
    notes: { flagged: { at: 7, flows: [PAGE] }, tested: {} },
    seen: [],
  };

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

  it('are each shown when picked, and stay until told to go on', () =>
    story((s) => {
      s.send({ _tag: 'FlowOpened', id: PAGE })
        .send(goes(1))
        .emitted(isIn(1))
        .emitted(started)
        .expectRunning('story');
      expect(s.state).toMatchObject({ from: 1, isPaused: true });
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      s.send(at(1))
        .emitted(isIn(1))
        .send({ _tag: 'Resumed' })
        .emitted(isIn(2))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 2, isPaused: false });
      s.send(at(2))
        .emitted(isIn(2))
        .send(goes(0))
        .emitted(isIn(0))
        .emitted(started);
      expect(s.state).toMatchObject({ from: 0, isPaused: true });
      s.send(at(0))
        .emitted(isIn(0))
        .send(goes(2))
        .emitted(isIn(2))
        .emitted(started);
      s.send({ _tag: 'Resumed' }).emitted(isIn(0)).emitted(started);
      expect(s.state).toMatchObject({ from: 0, isPaused: false });
      s.expectRunning('story');
    }));

  it('play over and over, and are ticked off once all were shown', () =>
    story((s) => {
      s.resolve('notes', flaggedPage);
      s.send({ _tag: 'FlowOpened', id: PAGE })
        .send(goes(1))
        .emitted(isIn(1))
        .emitted(started)
        .send({ _tag: 'Resumed' })
        .emitted(isIn(2))
        .emitted(started)
        .send({ _tag: 'Ended', report: report() })
        .emitted(isIn(0));
      expect(s.model.seen).toEqual([]);
      s.send({ _tag: 'Ended', report: report() })
        .emitted(isIn(0))
        .expectRunning('keepSeen');
      expect(s.model.seen).toEqual([PAGE]);
      expect(playing(s)).toEqual(['story']);
      expect(flowSaid(seen(s))).toBe('1 of 3');
    }));

  it('are never shown at Instant, and keep to the speed picked', () =>
    story((s) => {
      s.send({ _tag: 'SpeedPicked', speed: 'instant' })
        .send({ _tag: 'PickPlayed', id: PAGE })
        .emitted(isIn(0))
        .emitted(started);
      expect(s.model.speed).toBe(1);
      s.send(at(0)).emitted(isIn(0)).send({ _tag: 'SpeedPicked', speed: 2 });
      sets(s, 2);
      s.send({ _tag: 'Paused' });
      sets(s, 0);
      s.send({ _tag: 'SpeedPicked', speed: 3 });
      expect(playing(s)).toEqual(['story']);
    }));

  it('leave the app as it opens once they stop, and when one can’t be shown', () =>
    story((s) => {
      const begins = () =>
        s
          .send({ _tag: 'PickPlayed', id: PAGE })
          .emitted(isIn(0))
          .emitted(started);
      begins()
        .send({ _tag: 'Left' })
        .emitted(unmarked)
        .expectRunning('startOver')
        .resolve('startOver', undefined);
      begins()
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(ended(false))
        .expectRunning('startOver');
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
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
});
