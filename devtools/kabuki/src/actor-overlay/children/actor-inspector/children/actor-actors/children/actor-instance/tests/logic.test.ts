import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Instance } from '../index.ts';

const story = (play: (s: Steps<typeof Instance>) => void) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(
        Story.make(Instance, { props: { address: 'Notes', wide: 'page' } }),
        play,
      ),
    ),
  );

describe('Instance', () => {
  it('says what failed, until an action runs again', () =>
    story((s) => {
      s.send({
        _tag: 'Failed',
        problem: 'The app stopped answering what this Actor holds.',
      });
      expect(s.model.problem).toBe(
        'The app stopped answering what this Actor holds.',
      );
      s.send({ _tag: 'Ran', message: { _tag: 'Cleared' } }).expectRunning(
        'send',
      );
      expect(s.model.problem).toBeNull();
    }));
});
