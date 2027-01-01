import { Duration, Effect, Queue, Semaphore, Stream } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import {
  FlowRefused,
  hasReached,
} from '../../../../server/rpc/session/contract/index.ts';
import type {
  FlowAt,
  FlowNews,
  FlowPlace,
} from '../../../../server/rpc/session/contract/index.ts';
import type { FlowCalls } from './without.ts';
import { runtimeOf } from '../app/time/running.ts';
import { acting, NO_HANDS } from '../acting/acting.ts';
import { hasSound, keepSound, play } from '../acting/sounds.ts';

const makeStage = (app: AppRuntime, world: FakeWorld) => ({
  stage: Flow.stage(app, world),
  turns: Semaphore.makeUnsafe(1),
  until: undefined as FlowPlace | undefined,
});

const stages = new WeakMap<AppRuntime, ReturnType<typeof makeStage>>();

const stageFor = (app: AppRuntime, world: FakeWorld) => {
  const made = stages.get(app) ?? makeStage(app, world);
  stages.set(app, made);
  return made;
};

const OPENING_IS_SEEN = Duration.millis(900);

const NAME_IS_READ = Duration.millis(500);

export const flowCalls = (app: AppRuntime, world: FakeWorld): FlowCalls => {
  const held = stageFor(app, world);
  const { stage, turns } = held;
  return {
    flows: () => Effect.sync(() => Flow.list(world)),
    playFlow: ({ story, speed, from = 0, fromAct = 0, until }) =>
      Stream.callback<FlowNews, FlowRefused>((queue) =>
        Queue.into(
          Effect.gen(function* () {
            const path = yield* Effect.try({
              try: () => Flow.pathThrough(world, story),
              catch: (error) =>
                new FlowRefused({
                  reason: error instanceof Error ? error.message : `${error}`,
                }),
            });
            if (!Number.isInteger(from) || from < 0 || from >= story.length)
              return yield* new FlowRefused({
                reason: `The flow has no step ${from}`,
              });
            if (!Number.isInteger(fromAct) || fromAct < 0)
              return yield* new FlowRefused({
                reason: `The step has no action ${fromAct}`,
              });
            yield* runtimeOf(app);
            held.until = until;
            const tell = (at: FlowAt) => Queue.offer(queue, { _tag: 'At', at });
            if ('_tag' in path) {
              const report = yield* Flow.play(stage, path, {
                speed,
                from,
                onProgress: tell,
              });
              yield* Queue.offer(queue, { _tag: 'Ended', report });
              return;
            }
            const isWatched = speed !== 'instant';
            const hands = isWatched
              ? yield* acting(stage.clock, (sound, tune) => {
                  play(sound, tune);
                  Queue.offerUnsafe(queue, { _tag: 'Heard', sound, tune });
                })
              : NO_HANDS;
            let begun = 0;
            const report = yield* Flow.play(stage, path, {
              speed,
              from,
              fromAct,
              onTouch: hands.acts,
              onProgress: (at) =>
                Effect.gen(function* () {
                  const begins = !at.isSettingUp && begun !== at.step;
                  if (begins || at.isSettingUp) yield* hands.rest;
                  const isThere = () =>
                    held.until !== undefined && hasReached(at, held.until);
                  if (isThere() && !begins) yield* hands.sees;
                  if (isThere()) {
                    stage.clock.setSpeed(0);
                    held.until = undefined;
                  }
                  if (begins && isWatched && begun === 0 && from === 0) {
                    yield* tell({
                      step: 0,
                      act: null,
                      at: at.at,
                      isDone: true,
                    });
                    yield* stage.clock.sleep(OPENING_IS_SEEN);
                  }
                  yield* tell(at);
                  if (at.isDone) return yield* hands.sees;
                  if (!begins || !isWatched) return;
                  begun = at.step;
                  yield* stage.clock.sleep(NAME_IS_READ);
                  yield* hands.knows;
                }),
            });
            yield* Queue.offer(queue, { _tag: 'Ended', report });
          }).pipe(Effect.scoped, turns.withPermits(1)),
          queue,
        ),
      ),
    setFlowSpeed: ({ speed, until }) =>
      Effect.sync(() => {
        held.until = until;
        stage.clock.setSpeed(speed);
      }),
    flowSound: () => Effect.sync(hasSound),
    setFlowSound: ({ isOn }) => Effect.sync(() => keepSound(isOn)),
  };
};
