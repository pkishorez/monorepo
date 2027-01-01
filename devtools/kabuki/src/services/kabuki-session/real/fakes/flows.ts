import { Effect, Queue, Semaphore, Stream } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { FlowRefused } from '../../../../server/rpc/session/contract/index.ts';
import type { FlowNews } from '../../../../server/rpc/session/contract/index.ts';
import type { KabukiSessionCalls } from '../../contract/index.ts';
import { runtimeOf } from '../app/time/running.ts';
import { acting, NO_HANDS } from '../acting/acting.ts';
import { curtain, NO_CURTAIN } from '../acting/curtain.ts';
import type { Title } from '../acting/curtain.ts';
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

const titleIn =
  (
    world: FakeWorld,
    story: ReadonlyArray<string>,
    path: ReturnType<typeof Flow.pathThrough>,
    from: number,
  ) =>
  (step: number): Title => {
    const flow = Flow.list(world).flows.find(
      (one) => one.kind !== 'group' && one.story.join() === story.join(),
    );
    const state = flow?.states?.find((one) => one.step >= step);
    const next = path[Math.max(step, from, 1)] ?? path[0]!;
    return {
      of: flow?.name ?? 'Your flow',
      name: state?.name ?? next.name,
    };
  };

export const flowCalls = (
  app: AppRuntime,
  world: FakeWorld | undefined,
): FlowCalls => {
  if (world === undefined) return withoutFlows('This app runs no FakeWorld');
  const { stage, turns } = stageFor(app, world);
  return {
    flows: () => Effect.sync(() => Flow.list(world)),
    playFlow: ({ story, speed, from = 0, stops = [] }) =>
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
            const last = stops.length > 0 ? path.length : path.length - 1;
            if (!Number.isInteger(from) || from < 0 || from > last)
              return yield* new FlowRefused({
                reason: `The flow has no step ${from}`,
              });
            yield* runtimeOf(app);
            const hands =
              speed === 'instant'
                ? NO_HANDS
                : yield* acting(stage.clock, (sound, tune) => {
                    play(sound, tune);
                    Queue.offerUnsafe(queue, { _tag: 'Heard', sound, tune });
                  });
            const title = titleIn(world, story, path, from);
            const { falls, isRead, lifts } =
              speed === 'instant' ? NO_CURTAIN : yield* curtain(speed);
            const isOfStates = stops.length > 0;
            let begun = -1;
            yield* falls(title(stops[0] ?? from));
            const report = yield* Flow.play(stage, path, {
              speed,
              from,
              stops,
              onTouch: hands.acts,
              onProgress: (at) =>
                Effect.gen(function* () {
                  if (at.isDone)
                    return yield* isOfStates ? Effect.void : hands.sees;
                  const tell = Queue.offer(queue, { _tag: 'At', at });
                  if (at.isSettingUp) {
                    yield* hands.rest;
                    yield* tell;
                    return yield* falls(title(at.step));
                  }
                  const begins = !at.isStill && begun !== at.step;
                  if (at.isStill || begins) yield* hands.rest;
                  if (begins) yield* falls(title(at.step));
                  begun = at.step;
                  yield* isRead;
                  if (isOfStates) yield* tell;
                  yield* lifts;
                  if (!isOfStates) yield* tell;
                  if (begins) yield* hands.knows;
                }),
            });
            if (report.ok && !isOfStates) {
              yield* hands.rest;
              yield* falls({ ...title(from), name: '✓ Done' });
              yield* isRead;
            }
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
