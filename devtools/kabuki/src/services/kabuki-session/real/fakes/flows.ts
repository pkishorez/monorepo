import { Effect, Queue, Semaphore, Stream } from 'effect';
import { Flow } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { FlowPath } from '@kestack/kabuki/fake/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { FlowRefused } from '../../../../server/rpc/session/contract/index.ts';
import type {
  FlowAt,
  FlowNews,
} from '../../../../server/rpc/session/contract/index.ts';
import type { FlowCalls } from './without.ts';
import { runtimeOf } from '../app/time/running.ts';
import { acting, NO_HANDS } from '../acting/acting.ts';
import { curtain, NO_CURTAIN } from '../acting/curtain.ts';
import type { Title } from '../acting/curtain.ts';
import { hasSound, keepSound, play } from '../acting/sounds.ts';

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

const titleIn = (
  world: FakeWorld,
  story: ReadonlyArray<string>,
  path: FlowPath,
  from: number,
) => {
  const { flows } = Flow.list(world);
  const of =
    flows.find(
      (one) => one.kind === 'flow' && one.story.join() === story.join(),
    )?.name ?? 'Your flow';
  return (step: number): Title => ({
    of,
    name: (path[Math.max(step, from, 1)] ?? path[0]).name,
  });
};

export const flowCalls = (app: AppRuntime, world: FakeWorld): FlowCalls => {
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
            if (!Number.isInteger(from) || from < 0 || from >= story.length)
              return yield* new FlowRefused({
                reason: `The flow has no step ${from}`,
              });
            yield* runtimeOf(app);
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
            let begun = -1;
            yield* falls(title(from));
            const report = yield* Flow.play(stage, path, {
              speed,
              from,
              onTouch: hands.acts,
              onProgress: (at) =>
                Effect.gen(function* () {
                  if (at.isDone) return yield* hands.sees;
                  if (at.isSettingUp) {
                    yield* hands.rest;
                    yield* tell(at);
                    return yield* falls(title(at.step));
                  }
                  const begins = begun !== at.step;
                  if (begins) {
                    yield* hands.rest;
                    yield* falls(title(at.step));
                  }
                  begun = at.step;
                  yield* isRead;
                  yield* lifts;
                  yield* tell(at);
                  if (begins) yield* hands.knows;
                }),
            });
            if (report.ok) {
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
