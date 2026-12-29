import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Memories } from '../index.ts';
import type { Memory } from '../shape.ts';
import { seenMemories } from '../shared/index.ts';

const SHORT: Memory = {
  memoryId: 'short',
  list: 'all',
  text: 'Always keep answers short.',
  addedAt: 1,
  removedAt: null,
};

const METRIC: Memory = {
  ...SHORT,
  memoryId: 'metric',
  text: 'Use kilometres.',
  addedAt: 2,
};

type Play = Steps<typeof Memories>;

const story = (play: (s: Play) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Memories), play)));

const recovered = (s: Play) =>
  s.resolve('recover', { _tag: 'Recovered', memories: [SHORT] });

const kept = (s: Play, memoryId: string, turn: number) =>
  s.resolve('keep', `${memoryId}#${turn}`, { _tag: 'Kept', memoryId, turn });

const texts = (s: Play) => seenMemories(s.model).map(({ text }) => text);

describe('what it remembers', () => {
  it('is seen once it is kept, the newest first', () =>
    story((s) => {
      recovered(s).send({ _tag: 'RememberAsked', memory: METRIC });
      expect(texts(s)).toEqual([SHORT.text]);
      kept(s, 'metric', 1);
      expect(texts(s)).toEqual([METRIC.text, SHORT.text]);
    }));

  it('is kept once when asked twice at once', () =>
    story((s) => {
      recovered(s).send({ _tag: 'RememberAsked', memory: METRIC });
      s.send({
        _tag: 'RememberAsked',
        memory: { ...METRIC, memoryId: 'again' },
      });
      expect(s.model.memories).toEqual([SHORT, METRIC]);
    }));

  it('goes when it is forgotten, and comes back', () =>
    story((s) => {
      recovered(s).send({ _tag: 'ForgetAsked', memoryId: 'short', at: 5 });
      kept(s, 'short', 1);
      expect(texts(s)).toEqual([]);
      s.send({ _tag: 'RestoreAsked', memoryId: 'short' });
      kept(s, 'short', 2);
      expect(texts(s)).toEqual([SHORT.text]);
    }));

  it('says what it was changed to', () =>
    story((s) => {
      recovered(s).send({
        _tag: 'ChangeAsked',
        memoryId: 'short',
        text: 'Answer in one line.',
      });
      expect(texts(s)).toEqual([SHORT.text]);
      kept(s, 'short', 1);
      expect(texts(s)).toEqual(['Answer in one line.']);
    }));

  it('stays as it was when a change could not be kept', () =>
    story((s) => {
      recovered(s).send({ _tag: 'ForgetAsked', memoryId: 'short', at: 5 });
      s.send({ _tag: 'RememberAsked', memory: METRIC });
      for (const [memoryId, turn] of [
        ['short', 1],
        ['metric', 2],
      ] as const)
        s.resolve('keep', `${memoryId}#${turn}`, {
          _tag: 'NotKept',
          memoryId,
          turn,
          why: 'full',
        });
      expect(s.model.memories).toEqual([SHORT]);
      expect(s.model.refused).toEqual({ short: 'full', metric: 'full' });
    }));
});

describe('every order of events', () => {
  it('holds each memory once in every Story, which never ends, as each change is another turn', () => {
    Story.explore(
      Memories,
      {},
      {
        invariant: ({ model }) => {
          const ids = model.memories.map(({ memoryId }) => memoryId);
          expect(new Set(ids).size).toBe(ids.length);
        },
        workers: {
          recover: [{ _tag: 'Recovered', memories: [SHORT] }],
          keep: (key = '') => {
            const [memoryId = '', turn = ''] = key.split('#');
            return [
              { _tag: 'Kept', memoryId, turn: Number(turn) },
              { _tag: 'NotKept', memoryId, turn: Number(turn), why: 'full' },
            ];
          },
        },
        messages: [
          { _tag: 'RememberAsked', memory: METRIC },
          { _tag: 'ChangeAsked', memoryId: 'short', text: 'Else' },
          { _tag: 'ForgetAsked', memoryId: 'short', at: 5 },
          { _tag: 'RestoreAsked', memoryId: 'short' },
        ],
        depth: 6,
      },
    );
  });
});
