import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Inspector, isCard } from '../index.ts';

const story = (floats: boolean, play: (s: Steps<typeof Inspector>) => void) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(
        Story.make(Inspector, {
          input: { tab: 'play', wide: 'page', floats },
          props: { awake: true, speed: 1 },
        }),
        play,
      ),
    ),
  );

it('is a card over an app on fakes, whole once asked, on any tab, and small again only when asked', () =>
  story(true, (s) => {
    expect(isCard(s)).toBe(false);
    s.childEmit('fakeMode', { _tag: 'Found' });
    expect(isCard(s)).toBe(true);
    s.childEmit('fakeMode', { _tag: 'Widened' });
    expect(isCard(s)).toBe(false);
    s.send({ _tag: 'Switched', tab: 'fakes' }).emitted({
      _tag: 'Switched',
      tab: 'fakes',
    });
    expect(isCard(s)).toBe(false);
    s.send({ _tag: 'Shrunk' });
    expect(isCard(s)).toBe(true);
  }));

it('is never a card where a page places it', () =>
  story(false, (s) => {
    s.childEmit('fakeMode', { _tag: 'Found' });
    expect(isCard(s)).toBe(false);
  }));
