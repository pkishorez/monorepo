import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Console } from '../index.ts';
import { recalledCode, shownRuns } from '../shared/index.ts';

const seen = <A>(s: { readonly current: A }) => ({ ...s.current, data: {} });

const story = (play: (s: Steps<typeof Console>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Console, {}), play)));

const answered = (value: unknown) =>
  ({ _tag: 'Answered', result: { value } }) as const;

describe('Ready', () => {
  it('starts with nothing run', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Ready' });
      expect(shownRuns(seen(s))).toEqual([]);
    }));

  it('forgets every run when cleared', () =>
    story((s) => {
      s.send({ _tag: 'Ran', code: '1 + 1' })
        .expectRunning('evaluate')
        .resolve('evaluate', answered(2));
      s.send({ _tag: 'Cleared' });
      expect(s.model.runs).toEqual([]);
    }));
});

describe('Running', () => {
  it('lists what the code returned', () =>
    story((s) => {
      s.send({ _tag: 'Ran', code: 'document.title' }).expectRunning('evaluate');
      expect(s.state).toEqual({ _tag: 'Running', code: 'document.title' });
      s.resolve('evaluate', answered('Notes'));
      expect(s.state).toEqual({ _tag: 'Ready' });
      expect(shownRuns(seen(s))).toEqual([
        {
          id: 0,
          code: 'document.title',
          value: '"Notes"',
          error: null,
          stack: null,
        },
      ]);
    }));

  it('lists what the code threw', () =>
    story((s) => {
      s.send({ _tag: 'Ran', code: 'throw new Error("no")' })
        .expectRunning('evaluate')
        .resolve('evaluate', {
          _tag: 'Answered',
          result: { error: { message: 'no', stack: 'Error: no' } },
        });
      expect(shownRuns(seen(s))[0]?.error).toBe('no');
    }));

  it('runs one piece of code at a time', () =>
    story((s) => {
      s.send({ _tag: 'Ran', code: '1' }).expectRunning('evaluate');
      s.send({ _tag: 'Ran', code: '2' });
      expect(s.state).toEqual({ _tag: 'Running', code: '1' });
      s.resolve('evaluate', answered(1));
      expect(recalledCode(seen(s))).toEqual(['1']);
    }));
});

const answers = { evaluate: [answered(1), answered(null)] } as const;

const oneRun = ({
  running,
}: {
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) => running.filter(({ name }) => name === 'evaluate').length <= 1;

describe('its rules', () => {
  it('never runs two pieces of code at once', () =>
    Effect.runPromise(
      Story.check(
        Console,
        {},
        {
          messages: Schema.Union([
            Schema.TaggedStruct('Ran', { code: Schema.Literals(['1', '2']) }),
            Schema.TaggedStruct('Cleared', {}),
          ]),
          commands: answers,
          invariant: oneRun,
          runs: 200,
        },
      ),
    ));

  it('keeps them in every Story of six steps: never closed, as each run adds to the list', () => {
    expect(
      Story.explore(
        Console,
        {},
        {
          messages: [{ _tag: 'Ran', code: '1' }, { _tag: 'Cleared' }],
          commands: answers,
          invariant: oneRun,
          depth: 6,
        },
      ).closed,
    ).toBe(false);
  });
});
