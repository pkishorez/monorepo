import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Fakes } from '../index.ts';
import { fakesHeard, hasFakes, hasScenes } from '../shared/index.ts';

const reportOf = (id: string, reason: string | null = null) =>
  ({
    _tag: 'Reported',
    report: {
      id,
      ok: reason === null,
      scenes: [],
      failure:
        reason === null ? null : { scene: id, step: 0, reason, address: null },
    },
  }) as const;

const CLOCK = {
  name: 'clock',
  state: { kind: 'struct', fields: [] },
  value: { hour: 9 },
  initial: { hour: 8 },
  controls: [],
} as const;

const seen = <A>(s: { readonly current: A }) => ({ ...s.current, data: {} });

const story = (play: (s: Steps<typeof Fakes>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Fakes, {}), play)));

const atOpens = (s: Steps<typeof Fakes>) =>
  s
    .send({ _tag: 'Played', id: 'opens' })
    .expectRunning('play')
    .resolve('play', reportOf('opens'));

describe('Fresh', () => {
  it('starts at no Scene, and asks for the Scenes and the fakes', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Fresh' });
      s.expectRunning('scenes').expectRunning('fakes');
      expect(fakesHeard(seen(s))).toBe(false);
      s.resolve('scenes', { _tag: 'Listed', scenes: [] });
      s.resolve('fakes', { _tag: 'Heard', fakes: [CLOCK] });
      expect(fakesHeard(seen(s))).toBe(true);
      expect(hasScenes(seen(s))).toBe(false);
      expect(hasFakes(seen(s))).toBe(true);
    }));

  it('runs a control, and shows when it is refused', () =>
    story((s) => {
      s.send({ _tag: 'Ran', fake: 'clock', control: 'Break', payload: {} });
      s.expectRunning('control');
      s.resolve('control', { _tag: 'NotRun', problem: 'It is broken' });
      expect(s.model.refused).toBe('It is broken');
    }));
});

describe('Playing', () => {
  it('is at the Scene once it is played', () =>
    story((s) => {
      s.send({ _tag: 'Played', id: 'opens' }).expectRunning('play');
      expect(s.state).toEqual({ _tag: 'Playing', id: 'opens' });
      s.resolve('play', reportOf('opens'));
      expect(s.state).toEqual({ _tag: 'At', id: 'opens' });
    }));

  it('keeps why a Scene failed until it plays through', () =>
    story((s) => {
      s.send({ _tag: 'Played', id: 'opens' })
        .expectRunning('play')
        .resolve('play', reportOf('opens', 'it broke'));
      expect(s.model.failures).toEqual({ opens: 'it broke' });
      s.send({ _tag: 'Played', id: 'opens' })
        .expectRunning('play')
        .resolve('play', reportOf('opens'));
      expect(s.model.failures).toEqual({});
    }));

  it('goes back to no Scene when the play is refused', () =>
    story((s) => {
      s.send({ _tag: 'Played', id: 'gone' })
        .expectRunning('play')
        .resolve('play', {
          _tag: 'NotPlayed',
          problem: 'No Scene has the id gone',
        });
      expect(s.state).toEqual({ _tag: 'Fresh' });
      expect(s.model.problem).toBe('No Scene has the id gone');
    }));
});

describe('At', () => {
  it('plays another Scene, or the same one again', () =>
    story((s) => {
      atOpens(s).send({ _tag: 'Played', id: 'opens' }).expectRunning('play');
      expect(s.state).toEqual({ _tag: 'Playing', id: 'opens' });
      s.resolve('play', reportOf('opens'));
      expect(s.state).toEqual({ _tag: 'At', id: 'opens' });
    }));
});

const plays = {
  play: [
    reportOf('opens'),
    reportOf('opens', 'it broke'),
    { _tag: 'NotPlayed', problem: 'Away' },
  ] as const,
};

const onePlay = ({
  running,
}: {
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) => running.filter(({ name }) => name === 'play').length <= 1;

describe('its rules', () => {
  it('never plays two Scenes at once', () =>
    Effect.runPromise(
      Story.check(
        Fakes,
        {},
        {
          messages: Schema.TaggedStruct('Played', {
            id: Schema.Literals(['opens', 'opens/breaks']),
          }),
          commands: plays,
          invariant: onePlay,
          runs: 200,
        },
      ),
    ));

  it('keeps them in every Story', () => {
    expect(
      Story.explore(
        Fakes,
        {},
        {
          messages: [{ _tag: 'Played', id: 'opens' }],
          commands: plays,
          invariant: onePlay,
          depth: 12,
        },
      ).closed,
    ).toBe(true);
  });
});
