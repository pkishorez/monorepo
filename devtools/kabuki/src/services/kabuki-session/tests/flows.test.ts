import { Effect, Exit, Fiber, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { expect, it } from 'vitest';
import { Flow } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
import { inPage, startRecorder } from '../real/index.ts';
import { running, started } from './diary.ts';
import { Lamp, lampWorld } from './lamp.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const storyOf = (world: ReturnType<typeof lampWorld>, id: string) =>
  Flow.list(world).flows.find((one) => one.id === id)!.story;

const opened = Effect.gen(function* () {
  const world = lampWorld();
  const { app } = yield* running(Lamp, world.layer);
  const session = () =>
    Effect.provide(Effect.service(KabukiSession), inPage(app, world));
  const story = storyOf(world, 'power/on-and-off');
  return { card: yield* session(), agent: yield* session(), story, app, world };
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

it('stands still at the place it is let go to, and goes on from there', () =>
  run(
    Effect.gen(function* () {
      const { card, story } = yield* opened;
      const told: Array<number | 'Ended'> = [];
      const until = { step: 2, act: 0 };
      const played = yield* Effect.forkChild(
        Stream.runForEach(card.playFlow({ story, speed: 20, until }), (news) =>
          Effect.sync(() => {
            if (news._tag === 'At') told.push(news.at.step);
            if (news._tag === 'Ended') told.push('Ended');
          }),
        ),
      );
      yield* Effect.promise(() =>
        expect.poll(() => told.at(-1), { timeout: 4_000 }).toBe(2),
      );
      const then = told.length;
      yield* Effect.sleep('100 millis');
      expect(told).toHaveLength(then);
      yield* card.setFlowSpeed({ speed: 20 });
      yield* Fiber.join(played);
      expect(told.at(-1)).toBe('Ended');
    }),
  ));

it('opens the app anew, on a new History, with what the flow begins with already so', () =>
  run(
    Effect.gen(function* () {
      const { app, agent, world } = yield* opened;
      const first = app.runtime!;
      first.root.send({ _tag: 'Dimmed' });
      const before = startRecorder(app).line;
      app.stop();
      yield* Stream.runDrain(
        agent.playFlow({
          story: storyOf(world, 'power/lit'),
          speed: 'instant',
        }),
      );
      expect(app.runtime).not.toBe(first);
      expect(app.runtime!.running).toBe(true);
      const { line } = startRecorder(app);
      expect(line).not.toBe(before);
      expect(yield* agent.look({ address: 'Lamp' })).toMatchObject({
        model: { on: true, dimmed: false },
      });
      const history = agent.history({});
      yield* agent.send({ to: 'Lamp', message: { _tag: 'Dimmed' } });
      const told = yield* history.pipe(
        Stream.filter(({ entries }) => entries.at(-1)?.tag === 'Dimmed'),
        Stream.runHead,
        Effect.map(Option.getOrThrow),
      );
      expect(told.now.running).toBe(true);
    }),
  ));

it('has no flows, and says why it plays none, when the app runs no FakeWorld', () =>
  run(
    Effect.gen(function* () {
      const { app } = yield* started;
      const session = yield* Effect.provide(
        Effect.service(KabukiSession),
        inPage(app),
      );
      expect((yield* session.flows()).flows).toEqual([]);
      const refused = yield* Effect.flip(
        Stream.runDrain(session.playFlow({ story: [], speed: 'instant' })),
      );
      expect(refused).toMatchObject({ reason: 'This app runs no FakeWorld' });
    }),
  ));
