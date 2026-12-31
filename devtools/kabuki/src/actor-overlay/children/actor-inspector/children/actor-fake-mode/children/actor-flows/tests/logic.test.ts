import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import type { FlowReport } from '../../../../../../../../server/rpc/session/contract/index.ts';
import { Flows } from '../index.ts';
import {
  checkedSaid,
  choices,
  endSaid,
  flowRows,
  partRows,
} from '../shared/index.ts';

const NOTES = 'the notes';
const WRITING = 'a note';
const DRAFT = 'a draft';

const nothing = { needs: [], gives: [], ends: [], unless: [], do: [] };

const LISTED = {
  flows: [
    {
      id: 'notes',
      kind: 'group' as const,
      name: 'Notes',
      about: 'Writing notes',
      depth: 0,
      parent: null,
      story: [],
    },
    ...['saves', 'drops'].map((id) => ({
      id: `notes/${id}`,
      kind: 'flow' as const,
      name: id,
      about: null,
      depth: 1,
      parent: 'notes',
      story: ['opens', 'writes', id],
    })),
  ],
  openings: [{ id: 'opens', name: 'Opens', at: NOTES, gives: [], do: [] }],
  steps: [
    {
      ...nothing,
      id: 'writes',
      name: 'Writes',
      from: NOTES,
      to: WRITING,
      gives: [DRAFT],
      do: [
        { label: 'Taps “New”', by: 'person' as const },
        { label: 'Stays 2 s', by: 'time' as const, seconds: 2 },
      ],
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

const MOUNTED = { props: { isCard: true, listed: LISTED } };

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

const story = (tell: (s: Steps<typeof Flows>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Flows, MOUNTED), tell)),
  );

const seen = (s: Steps<typeof Flows>) => ({ ...s.current, data: {} });

const add = (s: Steps<typeof Flows>, ...ids: ReadonlyArray<string>) =>
  ids.reduce((so, id) => so.send({ _tag: 'Added', id }), s);

const offered = (s: Steps<typeof Flows>) =>
  choices(seen(s)).map(({ id }) => id);

const marks = (s: Steps<typeof Flows>) =>
  partRows(seen(s)).map(({ mark }) => mark);

describe('Telling a story', () => {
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
      s.send({ _tag: 'CutBack', to: 2 });
      expect(offered(s)).toEqual(['saves', 'drops']);
    }));

  it('shows what goes on behind it, from the step that starts it to the one that ends it', () =>
    story((s) => {
      add(s, ...STORY);
      expect(
        partRows(seen(s)).map(({ lanes, meanwhile }) => [lanes, meanwhile]),
      ).toEqual([
        [[null], null],
        [['Starts'], DRAFT],
        [['Ends'], null],
      ]);
    }));
});

describe('Playing', () => {
  const plays = (s: Steps<typeof Flows>) =>
    s
      .send({ _tag: 'FlowOpened', id: 'notes/saves' })
      .send({ _tag: 'Played' })
      .emitted({ _tag: 'Acted' })
      .emitted({ _tag: 'Marked', mark: { _tag: 'Playing', at: 0, total: 3 } })
      .expectRunning('story');

  const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

  it('marks the step and the act it is at, and says how long it took', () =>
    story((s) => {
      plays(s)
        .send(at(1, 1))
        .emitted({
          _tag: 'Marked',
          mark: { _tag: 'Playing', at: 1, total: 3 },
        });
      expect(marks(s)).toEqual(['Done', 'Now', 'None']);
      expect(partRows(seen(s))[1]?.acts?.map(({ mark }) => mark)).toEqual([
        'Done',
        'Now',
      ]);
      s.send({ _tag: 'Ended', report: report() }).emitted(unmarked);
      expect(marks(s)).toEqual(['Done', 'Done', 'Done']);
      expect(endSaid(seen(s))).toBe('Played to the end, 6 s in the app');
    }));

  it('opens the step that failed, and says why', () =>
    story((s) => {
      plays(s)
        .send({ _tag: 'Ended', report: report(1) })
        .emitted(unmarked)
        .emitted({ _tag: 'Failed' });
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
      expect(partRows(seen(s))[1]).toMatchObject({
        why: 'no room',
        acts: [{ mark: 'Failed' }, { mark: 'None' }],
      });
      add(s, 'writes');
      s.send({ _tag: 'CutBack', to: 2 });
      expect(marks(s)).toEqual(['None', 'None']);
    }));

  it('says why it could not play', () =>
    story((s) => {
      plays(s)
        .send({ _tag: 'Refused', why: 'gone' })
        .emitted(unmarked)
        .emitted({ _tag: 'Failed' });
      expect(s.model.refused).toBe('gone');
    }));

  it('stands still when paused, and goes on at the speed picked', () =>
    story((s) => {
      plays(s)
        .send({ _tag: 'Paused' })
        .resolve('setSpeed', undefined)
        .send({ _tag: 'SpeedPicked', speed: 3 })
        .send({ _tag: 'SpeedPicked', speed: 'instant' });
      expect(s.running.map(({ name }) => name)).toEqual(['story']);
      s.send({ _tag: 'Resumed' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'setSpeed',
        args: { speed: 3 },
      });
      s.expectRunning('setSpeed');
    }));
});

describe('Checking', () => {
  const checked = (id: string, failedAt: number | null = null) =>
    ({ _tag: 'Checked', id, report: report(failedAt) }) as const;

  it('plays every flow of a group in order, and marks each and the group', () =>
    story((s) => {
      s.send({ _tag: 'GroupPlayed', id: 'notes' });
      s.resolve('check', checked('notes/saves'));
      expect(checkedSaid(seen(s))).toBe('1 of 2 checked');
      s.resolve('check', checked('notes/drops', 1));
      expect(checkedSaid(seen(s))).toBe('1 failed, 1 passed');
      expect(flowRows(seen(s)).map(({ id, mark }) => [id, mark])).toEqual([
        ['notes', 'Failed'],
        ['notes/saves', 'Passed'],
        ['notes/drops', 'Failed'],
      ]);
      s.send({ _tag: 'FlowOpened', id: 'notes/drops' });
      expect(marks(s)).toEqual(['Done', 'Failed', 'None']);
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
          { _tag: 'CutBack', to: 1 },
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
        invariant: ({ running, model, props }) =>
          running.filter(({ name }) => name === 'story' || name === 'check')
            .length <= 1 &&
          (model.story.length === 0 ||
            props?.listed.openings.some(({ id }) => id === model.story[0]) ===
              true),
        depth: 30,
      }).closed,
    ).toBe(true);
  });
});
