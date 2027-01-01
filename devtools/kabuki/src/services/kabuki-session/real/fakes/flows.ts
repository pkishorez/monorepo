import { Effect, Queue, Semaphore, Stream } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { FlowRefused } from '../../../../server/rpc/session/contract/index.ts';
import type { FlowNews } from '../../../../server/rpc/session/contract/index.ts';
import type { KabukiSessionCalls } from '../../contract/index.ts';
import { runtimeOf } from '../app/time/running.ts';
import { acting, NO_HANDS } from '../acting/acting.ts';
import { caption, NO_CAPTION } from '../acting/caption.ts';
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
  (world: FakeWorld, story: ReadonlyArray<string>) =>
  (step: number): Title => {
    const flow = Flow.list(world).flows.find(
      (one) => one.kind !== 'group' && one.story.join() === story.join(),
    );
    const state = flow?.states?.find((one) => one.step >= step);
    if (flow === undefined) return { of: null, name: 'Your flow' };
    return state === undefined
      ? { of: null, name: flow.name }
      : { of: flow.name, name: state.name };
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
            const title = titleIn(world, story);
            const { falls, isRead, lifts } =
              speed === 'instant' ? NO_CURTAIN : yield* curtain;
            const captions = speed === 'instant' ? NO_CAPTION : yield* caption;
            const isOfStates = stops.length > 0;
            const nameOf = (step: number) =>
              isOfStates ? title(step).name : path[step]!.name;
            let begun = -1;
            yield* falls(title(stops[0] ?? from));
            const report = yield* Flow.play(stage, path, {
              speed,
              from,
              stops,
              onTouch: hands.acts,
              onProgress: (at) =>
                Effect.gen(function* () {
                  if (at.isStill || at.isSettingUp) yield* hands.rest;
                  const tell = Queue.offer(queue, { _tag: 'At', at });
                  if (at.isSettingUp) {
                    yield* tell;
                    yield* falls(title(at.step));
                    return yield* captions.goes;
                  }
                  yield* isRead;
                  if (isOfStates) yield* tell;
                  yield* lifts;
                  if (!isOfStates) yield* tell;
                  if (at.isStill) return yield* captions.ends(nameOf(at.step));
                  if (at.isDone) {
                    if (isOfStates) return;
                    yield* captions.ends(nameOf(at.step));
                    return yield* hands.reads;
                  }
                  if (begun === at.step) return;
                  begun = at.step;
                  yield* captions.begins(nameOf(at.step));
                  yield* hands.knows;
                }),
            });
            if (report.ok && !isOfStates)
              yield* captions.closes(title(path.length - 1).name);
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
