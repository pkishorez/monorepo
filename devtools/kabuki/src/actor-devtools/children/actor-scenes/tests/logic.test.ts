import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Scenes } from '../index.ts';

const mounted = { props: { awake: true } };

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

const story = (play: (s: Steps<typeof Scenes>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Scenes, mounted), play)),
  );

const atOpens = (s: Steps<typeof Scenes>) =>
  s
    .send({ _tag: 'Played', id: 'opens' })
    .expectRunning('play')
    .resolve('play', reportOf('opens'));

describe('Fresh', () => {
  it('starts at no Scene', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Fresh' });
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
          _tag: 'Refused',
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
    { _tag: 'Refused', problem: 'Away' },
  ] as const,
};

describe('its rules', () => {
  it('never plays two Scenes at once', () =>
    Effect.runPromise(
      Story.check(Scenes, mounted, {
        messages: Schema.TaggedStruct('Played', {
          id: Schema.Literals(['opens', 'opens/breaks']),
        }),
        commands: plays,
        invariant: ({ running }) =>
          running.filter(({ name }) => name === 'play').length <= 1,
        runs: 200,
      }),
    ));

  it('keeps them in every Story', () => {
    expect(
      Story.explore(Scenes, mounted, {
        messages: [{ _tag: 'Played', id: 'opens' }],
        commands: plays,
        invariant: ({ running }) =>
          running.filter(({ name }) => name === 'play').length <= 1,
        depth: 12,
      }).closed,
    ).toBe(true);
  });
});
