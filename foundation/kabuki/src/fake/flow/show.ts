import { Duration, Effect, Scheduler } from 'effect';
import { Snapshot } from '../../core/index.ts';
import type { Runtime } from '../../core/index.ts';
import { instancesIn, isOf } from '../instances.ts';
import { later } from '../on-screen.ts';
import { stateIds } from './flow.ts';
import type { ComponentState, States } from './flow.ts';
import { play } from './play.ts';
import type { FlowReport, PlayedStep, Progress, Speed } from './play.ts';
import type { FlowStage } from './stage.ts';

const SHOWN_FOR = 2_000;
const DRAWN_IN = 50;

interface Opened {
  readonly of: States;
  readonly runtime: Runtime<any>;
  readonly as: Snapshot;
  readonly path: Parameters<typeof Snapshot.put>[2];
}

const openedOn = new WeakMap<FlowStage, Opened>();

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const opened = (stage: FlowStage, of: States): Effect.Effect<Opened | string> =>
  Effect.gen(function* () {
    const before = openedOn.get(stage);
    if (before?.of === of && before.runtime === stage.runtime()) return before;
    const { failure } = yield* play(stage, [of.at]);
    if (failure !== null) return failure.reason;
    const runtime = stage.runtime()!;
    const found = instancesIn(runtime).find((one) => isOf(one, of.actor));
    if (found === undefined) return `there is no ${of.actor.name}`;
    const { path } = found.instance;
    const now: Opened = { of, runtime, as: runtime.snapshot, path };
    openedOn.set(stage, now);
    return now;
  });

const shown = (
  stage: FlowStage,
  { runtime, as, path }: Opened,
  state: ComponentState,
): Effect.Effect<string | undefined> =>
  Effect.gen(function* () {
    let why: string | undefined;
    const broke = ({ message }: ErrorEvent) => void (why ??= message);
    globalThis.addEventListener?.('error', broke);
    try {
      stage.look(Snapshot.put(runtime.actor, as, path, state));
      yield* later(DRAWN_IN);
    } catch (error) {
      why ??= messageOf(error);
    } finally {
      globalThis.removeEventListener?.('error', broke);
    }
    return why;
  });

export const show = (
  stage: FlowStage,
  of: States,
  {
    speed = 'instant',
    from = 0,
    onProgress = () => Effect.void,
  }: {
    readonly speed?: Speed;
    readonly from?: number;
    readonly onProgress?: (progress: Progress) => Effect.Effect<void>;
  } = {},
): Effect.Effect<FlowReport> =>
  Effect.gen(function* () {
    const { clock } = stage;
    const steps: Array<PlayedStep> = stateIds(of).map((id, index) => ({
      id,
      name: of.states[index]!.name,
      ok: false,
      from: null,
      to: null,
    }));
    const failed = (step: number, reason: string): FlowReport => ({
      ok: false,
      steps,
      failure: { step, act: null, reason },
    });
    const app = yield* opened(stage, of);
    if (typeof app === 'string') return failed(from, app);
    const start = clock.now();
    const now = () => Math.round(clock.now() - start) / 1_000;
    clock.setSpeed(speed === 'instant' ? 1 : speed);
    for (const [step, state] of of.states.entries()) {
      if (step < from) continue;
      const began = now();
      yield* onProgress({ step, act: null, at: began });
      const why = yield* shown(stage, app, state);
      if (why !== undefined) return failed(step, why);
      if (speed !== 'instant') yield* clock.sleep(Duration.millis(SHOWN_FOR));
      steps[step] = { ...steps[step]!, ok: true, from: began, to: now() };
    }
    return { ok: true, steps, failure: null };
  }).pipe(
    Effect.ensuring(Effect.sync(() => stage.clock.setSpeed(1))),
    Effect.provideService(Scheduler.Scheduler, stage.queue.scheduler),
  );
