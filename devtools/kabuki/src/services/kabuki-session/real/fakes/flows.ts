import { Effect, Queue, Semaphore, Stream } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { FlowRefused } from '../../../../server/rpc/session/contract/index.ts';
import type { FlowNews } from '../../../../server/rpc/session/contract/index.ts';
import type { KabukiSessionCalls } from '../../contract/index.ts';
import { runtimeOf } from '../app/time/running.ts';
import { acting } from '../acting/acting.ts';
import { hasSound, keepSound, play } from '../acting/sounds.ts';

type FlowCalls = Pick<
  KabukiSessionCalls,
  'flows' | 'playFlow' | 'setFlowSpeed' | 'flowSound' | 'setFlowSound'
>;

export const withoutFlows = (reason: string): FlowCalls => ({
  flows: () => Effect.succeed({ flows: [], openings: [], steps: [] }),
  playFlow: () => Stream.fail(new FlowRefused({ reason })),
  setFlowSpeed: () => Effect.void,
  flowSound: () => Effect.succeed(false),
  setFlowSound: () => Effect.void,
});

const makeStage = (app: AppRuntime, world: FakeWorld) => ({
  stage: Flow.stage(app, world),
  turns: Semaphore.makeUnsafe(1),
});

const stages = new WeakMap<AppRuntime, ReturnType<typeof makeStage>>();

const stageFor = (app: AppRuntime, world: FakeWorld) => {
  const made = stages.get(app) ?? makeStage(app, world);
  stages.set(app, made);
  return made;
};

export const flowCalls = (
  app: AppRuntime,
  world: FakeWorld | undefined,
): FlowCalls => {
  if (world === undefined) return withoutFlows('This app runs no FakeWorld');
  const { stage, turns } = stageFor(app, world);
  return {
    flows: () => Effect.sync(() => Flow.list(world)),
    playFlow: ({ story, speed, from = 0 }) =>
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
            if (!Number.isInteger(from) || path[from] === undefined)
              return yield* new FlowRefused({
                reason: `The flow has no step ${from}`,
              });
            yield* runtimeOf(app);
            const onTouch =
              speed === 'instant'
                ? () => Effect.void
                : yield* acting(stage.clock, (sound, tune) => {
                    play(sound, tune);
                    Queue.offerUnsafe(queue, { _tag: 'Heard', sound, tune });
                  });
            const report = yield* Flow.play(stage, path, {
              speed,
              from,
              onTouch,
              onProgress: (at) =>
                Effect.asVoid(Queue.offer(queue, { _tag: 'At', at })),
            });
            yield* Queue.offer(queue, { _tag: 'Ended', report });
          }).pipe(Effect.scoped, turns.withPermits(1)),
          queue,
        ),
      ),
    setFlowSpeed: ({ speed }) => Effect.sync(() => stage.clock.setSpeed(speed)),
    flowSound: () => Effect.sync(hasSound),
    setFlowSound: ({ isOn }) => Effect.sync(() => keepSound(isOn)),
  };
};
