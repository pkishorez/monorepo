import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Schedules } from '../index.ts';
import type { Schedule } from '../shape.ts';
import {
  inThisZone,
  runId,
  seenSchedules,
  waitingSchedules,
} from '../shared/index.ts';

const DUE = new Date('2026-01-05T09:00').getTime();
const A_WEEK_LATER = new Date('2026-01-12T09:00').getTime();
const LATE = DUE + 60 * 60 * 1000;

const CLEANUP: Schedule = {
  scheduleId: 'todos',
  list: 'all',
  chatId: 'errands',
  what: 'Clean up my todos',
  when: { _tag: 'Weekly', days: ['Monday'], time: '09:00' },
  isOn: true,
  nextAt: DUE,
  addedAt: 1,
  removedAt: null,
};

const ONCE: Schedule = {
  ...CLEANUP,
  scheduleId: 'videos',
  when: { _tag: 'Once', day: '2026-01-05', time: '09:00' },
  addedAt: 2,
};

const OPTIONS = {
  props: {
    chats: [{ chatId: 'errands', isRemoved: false, prompts: [], begun: null }],
  },
};

type Play = Steps<typeof Schedules>;

const story = (play: (s: Play) => void, options = OPTIONS) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Schedules, options), play)),
  );

const recovered = (s: Play, schedules: ReadonlyArray<Schedule> = [CLEANUP]) =>
  s.resolve('recover', { _tag: 'Recovered', schedules });

const handedOver = (
  more: Partial<{ scheduleId: string; chatId: string; at: number }> = {},
) =>
  ({
    _tag: 'HandedOver',
    scheduleId: 'todos',
    chatId: 'errands',
    due: DUE,
    at: DUE,
    ...more,
  }) as const;

const kept = (s: Play, turn: number, scheduleId = 'todos') =>
  s.resolve('keep', `${scheduleId}#${turn}`, {
    _tag: 'Kept',
    scheduleId,
    turn,
  });

const notKept = (s: Play, turn: number, scheduleId = 'todos') =>
  s.resolve('keep', `${scheduleId}#${turn}`, {
    _tag: 'NotKept',
    scheduleId,
    turn,
    why: 'full',
  });

const DROPPED = {
  _tag: 'RunsDropped',
  chatId: 'errands',
  scheduleId: 'todos',
} as const;

const change = (s: Play, asked: Partial<Pick<Schedule, 'isOn' | 'when'>>) => {
  s.send({ _tag: 'ChangeAsked', scheduleId: 'todos', change: asked, at: 1 });
  if (asked.isOn === false) s.emitted(DROPPED);
};

const waiting = (s: Play, props = OPTIONS.props) =>
  waitingSchedules({ model: s.model, props }).map(runId);

const seen = (s: Play) =>
  seenSchedules({ model: s.model, props: OPTIONS.props });

describe('a run', () => {
  it('is handed to its chat with the time it was due, and the next one waits', () =>
    story((s) => {
      recovered(s);
      expect(waiting(s)).toEqual([`todos@${DUE}`]);
      s.send({ _tag: 'CameDue', scheduleId: 'todos', due: DUE, at: LATE });
      s.emitted({
        _tag: 'RunDue',
        chatId: 'errands',
        runId: `todos@${DUE}`,
        what: 'Clean up my todos',
        due: DUE,
        at: LATE,
      });
      s.send(handedOver({ at: LATE }));
      expect(waiting(s)).toEqual([]);
      kept(s, 1);
      expect(waiting(s)).toEqual([`todos@${A_WEEK_LATER}`]);
    }));

  it('comes once for all the weeks this Computer slept through', () =>
    story((s) => {
      recovered(s);
      const back = A_WEEK_LATER + 1;
      s.send(handedOver({ at: back }));
      kept(s, 1);
      expect(waiting(s)).toEqual([
        `todos@${new Date('2026-01-19T09:00').getTime()}`,
      ]);
    }));

  it('that is once is done after it', () =>
    story((s) => {
      recovered(s, [ONCE]);
      s.send(handedOver({ scheduleId: 'videos' }));
      kept(s, 1, 'videos');
      expect(seen(s)[0]?.state).toBe('Done');
      expect(waiting(s)).toEqual([]);
    }));

  it('is not begun for a time that was just changed', () =>
    story((s) => {
      recovered(s);
      change(s, { isOn: false });
      s.send({ _tag: 'CameDue', scheduleId: 'todos', due: DUE, at: DUE });
      s.send(handedOver());
      expect(s.model.schedules[0]?.nextAt).toBeNull();
      change(s, { isOn: true });
      s.send({ _tag: 'CameDue', scheduleId: 'todos', due: DUE, at: DUE });
      expect(s.model.schedules[0]?.nextAt).not.toBeNull();
    }));

  it('does not come again when it could not be kept that it was', () =>
    story((s) => {
      recovered(s);
      s.send(handedOver());
      notKept(s, 1);
      expect(waiting(s)).toEqual([`todos@${A_WEEK_LATER}`]);
    }));

  it('stays handed over when a change made just before could not be kept', () =>
    story((s) => {
      recovered(s);
      s.send({
        _tag: 'ChangeAsked',
        scheduleId: 'todos',
        change: { what: 'Else' },
        at: 1,
      });
      s.send(handedOver());
      notKept(s, 2);
      expect(s.model.schedules).toEqual([{ ...CLEANUP, nextAt: A_WEEK_LATER }]);
    }));

  it.each([
    { _tag: 'RemoveAsked', scheduleId: 'todos', at: 5 },
    {
      _tag: 'ChangeAsked',
      scheduleId: 'todos',
      change: { isOn: false },
      at: 5,
    },
  ] as const)('that waits in its chat is dropped by %j', (asked) =>
    story((s) => {
      recovered(s);
      s.send(asked).emitted(DROPPED);
    }),
  );
});

describe('a schedule', () => {
  it('waits for nothing while it is paused, and for its next time once it is on', () =>
    story((s) => {
      recovered(s);
      change(s, { isOn: false });
      kept(s, 1);
      expect(seen(s)[0]?.state).toBe('Paused');
      expect(waiting(s)).toEqual([]);
      change(s, { isOn: true });
      kept(s, 2);
      expect(waiting(s)).toHaveLength(1);
    }));

  it('goes on without its chat, and is gone once nothing is left to come', () =>
    story((s) => {
      const [chat] = OPTIONS.props.chats;
      const props = {
        chats: [chat].flatMap((one) =>
          one === undefined ? [] : [{ ...one, isRemoved: true }],
        ),
      };
      recovered(s, [
        CLEANUP,
        ONCE,
        { ...ONCE, scheduleId: 'did', nextAt: null },
      ]);
      expect(seen(s)).toHaveLength(3);
      expect(
        seenSchedules({ model: s.model, props }).map(
          ({ scheduleId }) => scheduleId,
        ),
      ).toEqual(['videos', 'todos']);
      expect(waiting(s, props)).toHaveLength(2);
    }));

  it('belongs to the chat that did its last run', () =>
    story((s) => {
      recovered(s);
      s.send(handedOver({ chatId: 'new' }));
      kept(s, 1);
      expect(seen(s)).toEqual([]);
      expect(s.model.schedules[0]?.chatId).toBe('new');
    }));

  it('comes back after it was removed', () =>
    story((s) => {
      recovered(s)
        .send({ _tag: 'RemoveAsked', scheduleId: 'todos', at: 5 })
        .emitted(DROPPED);
      kept(s, 1);
      expect(seen(s)).toEqual([]);
      s.send({ _tag: 'RestoreAsked', scheduleId: 'todos' });
      kept(s, 2);
      expect(seen(s)).toHaveLength(1);
    }));

  it('is seen only once it is kept, and never when it could not be', () =>
    story((s) => {
      recovered(s, [CLEANUP]).send({ _tag: 'AddAsked', schedule: ONCE });
      expect(seen(s)).toHaveLength(1);
      expect(waiting(s)).toHaveLength(1);
      notKept(s, 1, 'videos');
      expect(s.model.schedules).toEqual([CLEANUP]);
    }));
});

describe('the same thing scheduled twice at once', () => {
  it('is one schedule', () =>
    story((s) => {
      recovered(s, []);
      s.send({ _tag: 'AddAsked', schedule: ONCE });
      s.send({ _tag: 'AddAsked', schedule: { ...ONCE, scheduleId: 'more' } });
      expect(s.model.schedules).toEqual([ONCE]);
      s.send({
        _tag: 'AddAsked',
        schedule: { ...ONCE, scheduleId: 'more', what: 'Else' },
      });
      expect(s.model.schedules).toHaveLength(2);
    }));
});

describe('after this Computer went to another time zone', () => {
  it('comes at its time there, and what was missed is still missed', () => {
    const elsewhere = { ...CLEANUP, nextAt: DUE + 5 * 60 * 60 * 1000 };
    expect(inThisZone(elsewhere, DUE - 1).nextAt).toBe(DUE);
    expect(inThisZone(elsewhere, elsewhere.nextAt)).toEqual(elsewhere);
    expect(inThisZone({ ...ONCE, nextAt: LATE }, DUE + 1).nextAt).toBe(LATE);
    expect(inThisZone({ ...CLEANUP, nextAt: null }, DUE).nextAt).toBeNull();
  });
});

describe('every order of events', () => {
  it('keeps its rules in every Story, which never ends, as each change is another turn', () => {
    Story.explore(Schedules, OPTIONS, {
      invariant: ({ state, model }) => {
        if (state._tag === 'Recovering') return;
        const ids = model.schedules.map(({ scheduleId }) => scheduleId);
        expect(new Set(ids).size).toBe(ids.length);
        for (const { isOn, nextAt } of model.schedules)
          if (!isOn) expect(nextAt).toBeNull();
      },
      workers: {
        recover: [{ _tag: 'Recovered', schedules: [CLEANUP] }],
        keep: (key = '') => {
          const [scheduleId = '', turn = ''] = key.split('#');
          return [
            { _tag: 'Kept', scheduleId, turn: Number(turn) },
            { _tag: 'NotKept', scheduleId, turn: Number(turn), why: 'full' },
          ];
        },
        waitForRun: [
          { _tag: 'CameDue', scheduleId: 'todos', due: DUE, at: DUE },
          handedOver(),
        ],
      },
      messages: [
        { _tag: 'AddAsked', schedule: ONCE },
        {
          _tag: 'ChangeAsked',
          scheduleId: 'todos',
          change: { isOn: false },
          at: 1,
        },
        {
          _tag: 'ChangeAsked',
          scheduleId: 'todos',
          change: { isOn: true },
          at: 1,
        },
        { _tag: 'RemoveAsked', scheduleId: 'todos', at: 5 },
        { _tag: 'RestoreAsked', scheduleId: 'todos' },
      ],
      depth: 5,
    });
  });
});
