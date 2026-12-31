import {
  Cause,
  Clock,
  Context,
  Effect,
  Fiber,
  Layer,
  Scheduler,
  Schema,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Processes } from '../contract/index.ts';
import type { NodeProgram } from '../contract/index.ts';

const FIRST_PORT = 41000;

const State = Schema.Struct({
  running: Schema.Array(Schema.String),
  starts: Schema.Finite,
  nextPort: Schema.Finite,
  breaks: Schema.Boolean,
  held: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const without = (running: ReadonlyArray<string>, name: string) =>
  running.filter((one) => one !== name);

type Program<Gives extends ReadonlyArray<Context.Key<any, any>>> = (
  program: NodeProgram,
) => Effect.Effect<
  unknown,
  unknown,
  Context.Service.Identifier<Gives[number]> | Scope.Scope
>;

export const processes = <
  const Gives extends ReadonlyArray<Context.Key<any, any>> = [],
>({
  host,
  gives,
  programs,
  otherwise,
}: {
  readonly host: string;
  readonly gives?: Gives;
  readonly programs: { readonly [name: string]: Program<NoInfer<Gives>> };
  /** What runs under any other name; left out, such a program stops at once. */
  readonly otherwise?: Program<NoInfer<Gives>>;
}) =>
  Fake.make({
    name: 'processes',
    state: State,
    initial: {
      running: [],
      starts: 0,
      nextPort: FIRST_PORT,
      breaks: false,
      held: false,
    },
    controls: {
      Crash: Fake.control(
        State,
        Schema.Struct({ name: Schema.String }).annotate({
          description: 'Ends the program running with this name.',
        }),
        ({ name }, state) =>
          SubscriptionRef.updateEffect(state, (now) =>
            now.running.includes(name)
              ? Effect.succeed({ ...now, running: without(now.running, name) })
              : Effect.fail(`${name} is not running`),
          ),
      ),
      BreakEveryStart: change(
        { breaks: true },
        'Ends every program as soon as it starts, from now on.',
      ),
      StartWell: change(
        { breaks: false },
        'Lets every program start well again.',
      ),
      HoldAnswers: change(
        { held: true },
        'Keeps every program starting, until it lets them go.',
      ),
      LetAnswersGo: change(
        { held: false },
        'Finishes starting the programs held, and starts at once again.',
      ),
    },
    layer: (state) =>
      Layer.effect(Processes)(
        Effect.gen(function* () {
          const given = Context.pick(
            Clock.Clock,
            Scheduler.Scheduler,
            ...(gives ?? []),
          )(yield* Effect.context<Context.Service.Identifier<Gives[number]>>());
          return {
            host,
            freePort: SubscriptionRef.modify(state, (now) => [
              now.nextPort,
              { ...now, nextPort: now.nextPort + 1 },
            ]),
            start: (program) =>
              Effect.gen(function* () {
                const { name } = program;
                yield* Fake.until(state, ({ held }) => !held);
                const { breaks } = yield* Effect.acquireRelease(
                  SubscriptionRef.updateAndGet(state, (now) => ({
                    ...now,
                    starts: now.starts + 1,
                    running: now.breaks
                      ? without(now.running, name)
                      : [...without(now.running, name), name],
                  })),
                  () =>
                    SubscriptionRef.update(state, (now) => ({
                      ...now,
                      running: without(now.running, name),
                    })),
                );
                const crashed = Fake.until(
                  state,
                  ({ running }) => !running.includes(name),
                ).pipe(Effect.as(`${name} stopped by itself (1)\nit crashed`));
                const run = programs[name] ?? otherwise;
                if (breaks || run === undefined)
                  return {
                    ended: Effect.succeed(
                      run === undefined
                        ? `${name} stopped by itself (1)\nthere is no such program here`
                        : `${name} stopped by itself (1)\nit is broken on purpose`,
                    ),
                  };
                const alone: Effect.Effect<unknown, unknown> =
                  Effect.updateContext(
                    Effect.scoped(run(program)),
                    () => given,
                  );
                const running = yield* Effect.forkScoped(alone);
                const endedByItself = Effect.map(
                  Fiber.await(running),
                  (exit) =>
                    `${name} stopped by itself\n${exit._tag === 'Failure' ? Cause.pretty(exit.cause) : 'it finished'}`,
                );
                return { ended: Effect.raceFirst(crashed, endedByItself) };
              }),
          };
        }),
      ),
  });
