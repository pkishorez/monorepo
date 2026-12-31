import { Effect, Queue, Stream } from 'effect';
import { Flow, Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { FlowRefused } from '../../../../server/rpc/session/contract/index.ts';
import type { FlowNews } from '../../../../server/rpc/session/contract/index.ts';
import type { KabukiSessionCalls } from '../../contract/index.ts';
import { runtimeOf } from '../app/time/running.ts';

type FlowCalls = Pick<
  KabukiSessionCalls,
  'flows' | 'playFlow' | 'setFlowSpeed'
>;

export const withoutFlows = (reason: string): FlowCalls => ({
  flows: () => Effect.succeed({ flows: [], openings: [], steps: [] }),
  playFlow: () => Stream.fail(new FlowRefused({ reason })),
  setFlowSpeed: () => Effect.void,
});

export const flowCalls = (
  app: AppRuntime,
  world: FakeWorld | undefined,
): FlowCalls => {
  if (world === undefined) return withoutFlows('This app runs no FakeWorld');
  const stage = Scene.stage(app, world);
  return {
    flows: () => Effect.sync(() => Flow.list(world)),
    playFlow: ({ story, speed }) =>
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
            yield* runtimeOf(app);
            const report = yield* Flow.play(stage, path, {
              speed,
              onProgress: (at) =>
                Effect.asVoid(Queue.offer(queue, { _tag: 'At', at })),
            });
            yield* Queue.offer(queue, { _tag: 'Ended', report });
          }),
          queue,
        ),
      ),
    setFlowSpeed: ({ speed }) => Effect.sync(() => stage.clock.setSpeed(speed)),
  };
};
