import { Deferred, Effect, Option, Ref } from 'effect';
import {
  ConnectionControl,
  ForceRefused,
  type RunningConnection,
} from '../../../server/rpc/control/contract/index.js';
import {
  type Answers,
  Control,
  type PluginsAnswers,
} from '../contract/index.js';
import { reach as reachSocket, single } from './single.js';

export { NotRunning, SingleError } from './single.js';

const answering = <A>(ref: Ref.Ref<Option.Option<A>>, given: A) =>
  Effect.acquireRelease(Ref.set(ref, Option.some(given)), () =>
    Ref.set(ref, Option.none()),
  );

export const hold = (path: string, name: string) =>
  Effect.gen(function* () {
    const answers = yield* Ref.make(Option.none<Answers>());
    const plugins = yield* Ref.make(Option.none<PluginsAnswers>());
    const stopping = yield* Deferred.make<void>();
    const taken = yield* single(path, {
      group: ConnectionControl,
      handlers: ConnectionControl.toLayer({
        status: () =>
          Effect.flatMap(
            Ref.get(answers),
            Option.match({
              onNone: () =>
                Effect.succeed<RunningConnection>({ name, id: '', url: null }),
              onSome: ({ status }) => status,
            }),
          ),
        stop: () =>
          Effect.flatMap(
            Ref.get(answers),
            Option.match({
              onNone: () => Deferred.succeed(stopping, undefined),
              onSome: ({ stop }) => stop,
            }),
          ),
        force: ({ plugin }) =>
          Effect.flatMap(
            Ref.get(plugins),
            Option.match({
              onNone: () =>
                Effect.fail(
                  new ForceRefused({
                    why: `${name} is not running its Plugins yet: it is still signing in`,
                  }),
                ),
              onSome: ({ force }) => force(plugin),
            }),
          ),
      }),
    });
    if (taken._tag === 'AlreadyRunning') return taken;
    return {
      _tag: 'Held',
      control: Control.of({
        answer: (given) => answering(answers, given),
        answerPlugins: (given) => answering(plugins, given),
      }),
      stopping: Deferred.await(stopping),
    } as const;
  });

export const reach = (path: string) => reachSocket(path, ConnectionControl);
