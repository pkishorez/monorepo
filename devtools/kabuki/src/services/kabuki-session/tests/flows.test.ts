import { Effect, Exit, Stream } from 'effect';
import type { Scope } from 'effect';
import { expect, it } from 'vitest';
import { Flow } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
import { inPage } from '../real/index.ts';
import { running } from './diary.ts';
import { Lamp, lampWorld } from './lamp.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const opened = Effect.gen(function* () {
  const world = lampWorld();
  const { app } = yield* running(Lamp, world.layer);
  const session = () =>
    Effect.provide(Effect.service(KabukiSession), inPage(app, world));
  const { story } = Flow.list(world).flows.find(
    ({ id }) => id === 'power/on-and-off',
  )!;
  return { card: yield* session(), agent: yield* session(), story };
});

it('plays one Flow at a time, whoever asks', () =>
  run(
    Effect.gen(function* () {
      const { card, agent, story } = yield* opened;
      const news: Array<string> = [];
      const played = (who: string, session: KabukiSession['Service']) =>
        Stream.runForEach(session.playFlow({ story, speed: 'instant' }), () =>
          Effect.sync(() => {
            if (news.at(-1) !== who) news.push(who);
          }),
        );
      yield* Effect.all([played('card', card), played('agent', agent)], {
        concurrency: 'unbounded',
      });
      expect(news).toEqual(['card', 'agent']);
    }),
  ));

it('refuses to begin at a step the Flow does not have', () =>
  run(
    Effect.gen(function* () {
      const { card, story } = yield* opened;
      for (const from of [-1, 0.5, story.length]) {
        const exit = yield* Effect.exit(
          Stream.runDrain(card.playFlow({ story, speed: 'instant', from })),
        );
        expect(Exit.isFailure(exit), `from ${from}`).toBe(true);
      }
    }),
  ));
