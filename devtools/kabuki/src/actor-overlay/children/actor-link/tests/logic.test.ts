import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Link } from '../index.ts';

const story = (play: (s: Steps<typeof Link>) => void) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Link, { props: { awake: true } }), play),
    ),
  );

describe('Link', () => {
  it('says why taking the name over failed, until it hears the app again', () =>
    story((s) => {
      s.send({ _tag: 'TookOver' })
        .expectRunning('takeOver')
        .resolve('takeOver', {
          _tag: 'Failed',
          problem: 'The name could not be taken over.',
        });
      expect(s.model.problem).toBe('The name could not be taken over.');
      s.send({
        _tag: 'Heard',
        link: {
          status: 'Connected',
          name: 'notes',
          devtools: null,
          url: null,
          reason: null,
        },
      });
      expect(s.model.problem).toBeNull();
    }));
});
