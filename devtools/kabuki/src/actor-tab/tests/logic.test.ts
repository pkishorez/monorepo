import { Arbitrary, Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { Tab } from '../index.ts';
import type { Served } from '../shape.ts';

const served: Served = {
  app: { name: 'Diary' } as AppRuntime,
  kind: 'Page',
  isOnFakes: false,
  answers: Layer.empty as Served['answers'],
};

const attached = {
  _tag: 'Attached',
  served,
  asked: { name: 'diary' },
  page: 'http://localhost:5173/',
  isBuild: false,
} as const;

const chosen = {
  _tag: 'Chosen',
  name: 'diary',
  url: 'http://localhost:14400',
  token: null,
  environment: 'localhost:5173',
} as const;

const story = (play: (s: Steps<typeof Tab>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Tab), play)));

const dialing = (s: Steps<typeof Tab>) =>
  s.send(attached).resolve('choose', chosen);

describe('Off', () => {
  it('dials nothing until a page attaches, then chooses where to dial', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Off' });
      expect(s.running).toEqual([]);
      s.send({ _tag: 'Retried' }).send(attached);
      expect(s.state).toMatchObject({ _tag: 'Choosing', isBuild: false });
      s.expectRunning('choose');
    }));
});

describe('Choosing', () => {
  it('dials DevTools under the name and at the URL it chose', () =>
    story((s) => {
      dialing(s);
      expect(s.state).toEqual({ _tag: 'Looking', takeOver: false, wait: 500 });
      expect(s.model).toMatchObject({
        name: 'diary',
        url: 'http://localhost:14400',
        environment: 'localhost:5173',
        attempt: 1,
      });
      s.expectRunning('line', '1');
    }));

  it('stays switched off in a build opened without the switch', () =>
    story((s) => {
      s.send(attached).resolve('choose', { _tag: 'Unswitched' });
      expect(s.state).toEqual({ _tag: 'SwitchedOff' });
      expect(s.running).toEqual([]);
    }));
});

describe('Looking and Connected', () => {
  it('is connected once DevTools holds the name, on the same line', () =>
    story((s) => {
      dialing(s).send({ _tag: 'Held', devtools: 'http://devtools/diary' });
      expect(s.state).toEqual({
        _tag: 'Connected',
        devtools: 'http://devtools/diary',
      });
      s.expectRunning('line', '1');
    }));

  it('dials again at once when a line that opened closes', () =>
    story((s) => {
      dialing(s)
        .send({ _tag: 'Held', devtools: null })
        .resolve('line', '1', { _tag: 'Closed', opened: true });
      expect(s.state).toEqual({ _tag: 'Looking', takeOver: false, wait: 500 });
      s.expectRunning('line', '2');
    }));
});

describe('Unreachable', () => {
  it('waits longer each time DevTools cannot be reached, up to ten seconds', () =>
    story((s) => {
      dialing(s);
      const waits: Array<number> = [];
      for (let attempt = 1; attempt <= 7; attempt++) {
        s.resolve('line', String(attempt), { _tag: 'Closed', opened: false });
        if (s.state._tag === 'Unreachable') waits.push(s.state.wait);
        s.expectRunning('wait').resolve('wait', { _tag: 'Waited' });
      }
      expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 10_000, 10_000]);
    }));

  it('dials again at once on Retry, from the shortest wait', () =>
    story((s) => {
      dialing(s)
        .resolve('line', '1', { _tag: 'Closed', opened: false })
        .send({ _tag: 'Retried' });
      expect(s.state).toEqual({ _tag: 'Looking', takeOver: false, wait: 500 });
      s.expectRunning('line', '2');
    }));

  it('dials a new URL at once, and keeps it for the app', () =>
    story((s) => {
      dialing(s)
        .resolve('line', '1', { _tag: 'Closed', opened: false })
        .send({ _tag: 'Moved', url: 'http://127.0.0.1:14401', token: 't' })
        .expectRunning('saveDialed');
      expect(s.model).toMatchObject({
        url: 'http://127.0.0.1:14401',
        token: 't',
      });
      s.expectRunning('line', '2');
      s.send({ _tag: 'Moved' }).expectRunning('saveDialed');
      expect(s.model).toMatchObject({
        url: '/__devtools',
        token: null,
      });
    }));
});

describe('Refused', () => {
  it('stops dialing when DevTools speaks another protocol, until Retry', () =>
    story((s) => {
      dialing(s).resolve('line', '1', { _tag: 'Refused', why: 'PageOlder' });
      expect(s.state).toEqual({ _tag: 'Refused', why: 'PageOlder' });
      expect(s.running).toEqual([]);
      s.send({ _tag: 'Retried' });
      s.expectRunning('line', '2');
    }));
});

describe('Taken and TakenOver', () => {
  it('waits for a person when another tab holds the name', () =>
    story((s) => {
      dialing(s).resolve('line', '1', { _tag: 'Refused', why: 'Taken' });
      expect(s.state).toEqual({ _tag: 'Taken' });
      expect(s.running).toEqual([]);
      s.send({ _tag: 'TookOver' });
      expect(s.state).toEqual({ _tag: 'Looking', takeOver: true, wait: 500 });
    }));

  it('dials under a new name, and keeps it for this tab', () =>
    story((s) => {
      dialing(s)
        .resolve('line', '1', { _tag: 'Refused', why: 'Taken' })
        .send({ _tag: 'Renamed', name: 'brave-otter' })
        .expectRunning('keepName');
      expect(s.model.name).toBe('brave-otter');
      s.expectRunning('line', '2');
    }));

  it('takes the name back after another tab took it over', () =>
    story((s) => {
      dialing(s)
        .send({ _tag: 'Held', devtools: null })
        .resolve('line', '1', { _tag: 'Refused', why: 'TakenOver' });
      expect(s.state).toEqual({ _tag: 'TakenOver' });
      s.send({ _tag: 'Retried' });
      expect(s.state._tag).toBe('TakenOver');
      s.send({ _tag: 'TookOver' });
      expect(s.state).toEqual({ _tag: 'Looking', takeOver: true, wait: 500 });
    }));
});

describe('Detached', () => {
  it('hangs up and lets the page go, from any State', () =>
    story((s) => {
      dialing(s).send({ _tag: 'Detached' });
      expect(s.state).toEqual({ _tag: 'Off' });
      expect(s.model.served).toBeNull();
      expect(s.running).toEqual([]);
    }));
});

describe('in any order', () => {
  const messages = [
    attached,
    { _tag: 'Detached' },
    { _tag: 'TookOver' },
    { _tag: 'Renamed', name: 'brave-otter' },
    { _tag: 'Retried' },
    { _tag: 'Moved', url: 'http://127.0.0.1:14401' },
  ] as const;

  const rules = {
    workers: {
      choose: [chosen, { _tag: 'Unswitched' }],
      line: [
        { _tag: 'Held', devtools: null },
        { _tag: 'Closed', opened: true },
        { _tag: 'Closed', opened: false },
        { _tag: 'Refused', why: 'Taken' },
        { _tag: 'Refused', why: 'PageNewer' },
      ],
      wait: [{ _tag: 'Waited' }],
    },
    invariant: ({ state, model, running }) => {
      const workers = running.filter(({ kind }) => kind === 'worker');
      const expected =
        state._tag === 'Looking' || state._tag === 'Connected'
          ? [{ kind: 'worker', name: 'line', key: String(model.attempt) }]
          : state._tag === 'Choosing'
            ? [{ kind: 'worker', name: 'choose' }]
            : state._tag === 'Unreachable'
              ? [{ kind: 'worker', name: 'wait' }]
              : [];
      expect(workers).toEqual(expected);
      expect(model.served === null).toBe(state._tag === 'Off');
      if (state._tag === 'Looking' || state._tag === 'Unreachable')
        expect(state.wait).toBeLessThanOrEqual(10_000);
    },
  } satisfies Omit<ExploreOptions<typeof Tab>, 'depth' | 'messages'>;

  it('keeps its rules in every Story of eight steps; it never closes, as each dial counts up', () => {
    expect(
      Story.explore(Tab, {}, { ...rules, messages, depth: 8 }).closed,
    ).toBe(false);
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(
        Tab,
        {},
        {
          ...rules,
          messages: Arbitrary.map(
            Arbitrary.schema(
              Schema.Int.check(
                Schema.isBetween({ minimum: 0, maximum: messages.length - 1 }),
              ),
            ),
            (at) => messages[at]!,
          ),
          runs: 200,
        },
      ),
    ));
});
