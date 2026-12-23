import { Arbitrary, Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import type { TabClient } from '../../../../../../../rpc/contract/index.ts';
import { Session } from '../index.ts';
import type { Line } from '../../../../../../../rpc/contract/index.ts';

const client = {} as TabClient;

const line = (id: string): Line => ({
  id,
  name: 'diary',
  app: 'Diary',
  kind: 'Page',
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: null,
  connectedAt: 0,
  client,
});

const FIRST = line('first');
const SECOND = line('second');

const mounted = { input: FIRST };

const story = (play: (s: Steps<typeof Session>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Session, mounted), play)),
  );

const dropped = (s: Steps<typeof Session>) =>
  s.resolve('beat', 'first', { _tag: 'Dropped', line: 'first', at: 5 });

describe('Connected', () => {
  it('holds the line it was opened with, and listens to it', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Connected', line: FIRST });
      s.expectRunning('beat', 'first');
    }));

  it('gives the name to a new line only over the one it was told of', () =>
    story((s) => {
      s.send({ _tag: 'Dialed', line: SECOND, over: 'second' });
      expect(s.state).toEqual({ _tag: 'Connected', line: FIRST });
      s.send({ _tag: 'Dialed', line: SECOND, over: 'first' });
      expect(s.state).toEqual({ _tag: 'Connected', line: SECOND });
      s.expectRunning('beat', 'second');
    }));

  it('follows its page, and no other line’s', () =>
    story((s) => {
      s.send({ _tag: 'Moved', line: 'second', url: 'http://elsewhere/' });
      expect(s.state).toEqual({ _tag: 'Connected', line: FIRST });
      s.send({ _tag: 'Moved', line: 'first', url: 'http://localhost/2' });
      expect(s.state).toMatchObject({
        _tag: 'Connected',
        line: { id: 'first', url: 'http://localhost/2' },
      });
      s.expectRunning('beat', 'first');
    }));
});

describe('Reconnecting', () => {
  it('waits for its page once its line drops or stops answering', () =>
    story((s) => {
      dropped(s);
      expect(s.state).toEqual({ _tag: 'Reconnecting', line: FIRST, since: 5 });
      expect(s.running).toEqual([{ kind: 'worker', name: 'grace' }]);
    }));

  it('leaves a line it no longer holds to drop alone', () =>
    story((s) => {
      s.send({ _tag: 'Dropped', line: 'second', at: 5 });
      expect(s.state._tag).toBe('Connected');
    }));

  it('is the same Session again when a page dials back with its name', () =>
    story((s) => {
      dropped(s);
      s.send({ _tag: 'Dialed', line: SECOND, over: 'first' });
      expect(s.state).toEqual({ _tag: 'Connected', line: SECOND });
      s.expectRunning('beat', 'second');
    }));

  it('is gone once no page came back in time', () =>
    story((s) => {
      dropped(s);
      s.resolve('grace', { _tag: 'GraceEnded' }).emitted({ _tag: 'Went' });
    }));
});

describe('in any order', () => {
  const messages = [
    { _tag: 'Dialed', line: FIRST, over: 'first' },
    { _tag: 'Dialed', line: SECOND, over: 'first' },
    { _tag: 'Dialed', line: FIRST, over: 'second' },
    { _tag: 'Dropped', line: 'first', at: 5 },
    { _tag: 'Dropped', line: 'second', at: 5 },
    { _tag: 'Moved', line: 'first', url: 'http://localhost/2' },
    { _tag: 'Moved', line: 'second', url: 'http://localhost/2' },
  ] as const;

  const rules = {
    workers: {
      beat: (key: string | undefined) =>
        [{ _tag: 'Dropped', line: key ?? '', at: 5 }] as const,
      grace: [{ _tag: 'GraceEnded' }],
    },
    invariant: ({ state, running }) => {
      expect(running).toEqual(
        state._tag === 'Connected'
          ? [{ kind: 'worker', name: 'beat', key: state.line.id }]
          : [{ kind: 'worker', name: 'grace' }],
      );
    },
    transition: ({ before, message, after }) => {
      if (after.state._tag === 'Reconnecting')
        expect(after.state.line).toBe(before.state.line);
      if (
        before.state._tag === 'Connected' &&
        after.state._tag === 'Connected' &&
        after.state.line.id !== before.state.line.id
      )
        expect(message).toMatchObject({
          _tag: 'Dialed',
          over: before.state.line.id,
        });
    },
  } satisfies Omit<ExploreOptions<typeof Session>, 'depth' | 'messages'>;

  it('keeps its rules in every Story, and runs out of new ones', () => {
    expect(
      Story.explore(Session, mounted, { ...rules, messages, depth: 20 }),
    ).toEqual({ states: 8, closed: true });
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(Session, mounted, {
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
      }),
    ));
});
