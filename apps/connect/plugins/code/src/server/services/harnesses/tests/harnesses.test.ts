import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { HarnessCard } from '../../../../plugin.ts';
import { type FakeOptions, fakeEdges } from '../../../fake.ts';
import { withStore } from '../../../tests/world.ts';
import type { StoreService } from '../../store/contract/index.ts';
import { openHarnesses } from '../real/harnesses.ts';

const opened = (store: StoreService, options: FakeOptions) =>
  Effect.gen(function* () {
    const edges = yield* Layer.build(
      fakeEdges({ linger: '1 millis', ...options }),
    );
    return yield* openHarnesses(store.settings).pipe(
      Effect.provideContext(edges),
    );
  });

const checked = (cards: Stream.Stream<ReadonlyArray<HarnessCard>>) =>
  Effect.map(
    Stream.runHead(
      cards.pipe(
        Stream.filter((all) =>
          all.every(({ found }) => found._tag !== 'Checking'),
        ),
      ),
    ),
    (head) => (head._tag === 'Some' ? head.value : []),
  );

const foundOf = (cards: ReadonlyArray<HarnessCard>) =>
  Object.fromEntries(cards.map(({ harness, found }) => [harness, found]));

describe('harness setup on a Computer', () => {
  it('finds each harness: signed in, signed out with how to sign in, or not installed', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const harnesses = yield* opened(store, {
          installed: ['claude', 'codex'],
          signedOut: ['codex'],
        });
        const cards = yield* checked(harnesses.cards);
        expect(foundOf(cards)).toEqual({
          claude: { _tag: 'Ready', version: expect.any(String) },
          codex: { _tag: 'SignedOut', signIn: 'codex login' },
          antigravity: {
            _tag: 'Missing',
            install: expect.stringContaining('agy'),
          },
        });
        expect(cards.every(({ enabled }) => !enabled)).toBe(true);
        expect(cards[0]!.models.map(({ id }) => id)).toEqual([
          'default',
          'opus',
          'sonnet',
          'haiku',
        ]);
      }),
    ));

  it('enables only a harness that is ready, and keeps that in the Instance data', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const harnesses = yield* opened(store, { signedOut: ['codex'] });
        yield* checked(harnesses.cards);
        const refused = yield* Effect.flip(harnesses.enable('codex'));
        expect(refused).toMatchObject({
          _tag: 'HarnessNotReady',
          why: 'It is not signed in: run codex login',
        });
        const card = yield* harnesses.enable('claude');
        expect(card.enabled).toBe(true);
        expect(yield* store.settings.enabled).toEqual(['claude']);
        const again = yield* opened(store, { signedOut: ['codex'] });
        expect((yield* checked(again.cards))[0]!.enabled).toBe(true);
        yield* harnesses.disable('claude');
        expect(yield* store.settings.enabled).toEqual([]);
      }),
    ));

  it('tests an enabled harness with a one-line prompt and shows its reply', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const harnesses = yield* opened(store, {
          installed: ['claude', 'codex', 'antigravity'],
          signedOut: [],
        });
        yield* checked(harnesses.cards);
        const refused = yield* Effect.flip(harnesses.test('claude'));
        expect(refused._tag).toBe('HarnessNotEnabled');
        for (const harness of ['claude', 'codex', 'antigravity'] as const)
          yield* harnesses.enable(harness);
        expect(yield* harnesses.test('claude')).toBe('apple');
        expect(yield* harnesses.test('codex')).toBe('one');
        expect(yield* harnesses.test('antigravity')).toBe('{"word":"hi"}');
      }),
    ));

  it('checks every harness again on request', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const harnesses = yield* opened(store, {});
        yield* harnesses.check;
        const cards = yield* checked(harnesses.cards);
        expect(cards.map(({ found }) => found._tag)).toEqual([
          'Ready',
          'SignedOut',
          'Missing',
        ]);
      }),
    ));
});
