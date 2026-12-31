import {
  Cause,
  Clock,
  Context,
  Effect,
  Fiber,
  Layer,
  Scheduler,
  Schema,
  Semaphore,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectProcess } from '../contract/index.ts';
import type { ConnectProgram } from '../contract/index.ts';

const State = Schema.Struct({
  running: Schema.NullOr(Schema.String),
  env: Schema.NullOr(Schema.Record(Schema.String, Schema.String)),
  starts: Schema.Finite,
  breaks: Schema.Boolean,
  held: Schema.Boolean,
});

type State = typeof State.Type;

const CRASHED = 'Connect stopped by itself (1)\nit is broken on purpose';

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const stopped = (now: State): State => ({ ...now, running: null });

export const connectProcess = <
  const Gives extends ReadonlyArray<Context.Key<any, any>> = [],
>({
  gives,
  run,
}: {
  readonly gives?: Gives;
  readonly run: (
    program: ConnectProgram,
  ) => Effect.Effect<
    unknown,
    unknown,
    Context.Service.Identifier<Gives[number]> | Scope.Scope
  >;
}) =>
  Fake.make({
    name: 'connectProcess',
    state: State,
    initial: {
      running: null,
      env: null,
      starts: 0,
      breaks: false,
      held: false,
    },
    controls: {
      Crash: Fake.control(
        State,
        Schema.Struct({}).annotate({
          description: 'Ends the Connect that is running.',
        }),
        (_, state) =>
          SubscriptionRef.updateEffect(state, (now) =>
            now.running === null
              ? Effect.fail('Connect is not running')
              : Effect.succeed(stopped(now)),
          ),
      ),
      BreakEveryStart: change(
        { breaks: true },
        'Ends every Connect as soon as it starts, from now on.',
      ),
      StartWell: change(
        { breaks: false },
        'Lets every Connect start well again.',
      ),
      HoldAnswers: change(
        { held: true },
        'Keeps every Connect starting, until it lets them go.',
      ),
      LetAnswersGo: change(
        { held: false },
        'Finishes starting the Connects held, and starts at once again.',
      ),
    },
    layer: (state) =>
      Layer.effect(ConnectProcess)(
        Effect.gen(function* () {
          const given = Context.pick(
            Clock.Clock,
            Scheduler.Scheduler,
            ...(gives ?? []),
          )(yield* Effect.context<Context.Service.Identifier<Gives[number]>>());
          const oneAtATime = yield* Semaphore.make(1);
          return {
            start: (program) =>
              Effect.gen(function* () {
                yield* oneAtATime.takeScoped(1);
                yield* Fake.until(state, ({ held }) => !held);
                const { breaks } = yield* Effect.acquireRelease(
                  SubscriptionRef.updateAndGet(state, (now) => ({
                    ...now,
                    starts: now.starts + 1,
                    running: now.breaks ? null : program.file,
                    env: program.env,
                  })),
                  () => SubscriptionRef.update(state, stopped),
                );
                const crashed = Fake.until(
                  state,
                  ({ running }) => running === null,
                ).pipe(Effect.as(CRASHED));
                if (breaks) return { ended: crashed };
                const alone: Effect.Effect<unknown, unknown> =
                  Effect.updateContext(
                    Effect.scoped(run(program)),
                    () => given,
                  );
                const running = yield* Effect.forkScoped(alone);
                const endedByItself = Effect.map(
                  Fiber.await(running),
                  (exit) =>
                    `Connect stopped by itself\n${exit._tag === 'Failure' ? Cause.pretty(exit.cause) : 'it finished'}`,
                );
                return { ended: Effect.raceFirst(crashed, endedByItself) };
              }),
          };
        }),
      ),
  });
