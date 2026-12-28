import { Console, Effect, Layer, Queue } from 'effect';
import { Argument, Command } from 'effect/cli';
import { connectRuntime } from '@kestack/devtools-kabuki/program';
import { Runtime } from '@kestack/kabuki';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { TodosClient, whyRefused } from '../todos/client/index.ts';
import { Title } from '../todos/contract/index.ts';
import { Cli, lineOf } from './actor-cli/index.ts';
import { services } from './services.ts';

const live = Effect.gen(function* () {
  const runtime = yield* Runtime.scoped(Cli, {
    layer: Layer.succeedContext(
      yield* Effect.context<Accounts | DeviceSignIn | TodosClient>(),
    ),
  });
  yield* connectRuntime(runtime, { name: 'todos' });
  const changes = yield* runtime.changes;
  let told: string | null = null;
  while (true) {
    const { root } = yield* Queue.take(changes);
    const line = lineOf(root);
    if (line !== null && line !== told) yield* Console.log(line);
    told = line;
    if (root.state._tag === 'SignedOut') return;
  }
}).pipe(Effect.scoped, Effect.provide(services));

const add = Command.make(
  'add',
  { title: Argument.String('title').pipe(Argument.withSchema(Title)) },
  ({ title }) =>
    Effect.flatMap(TodosClient, (todos) => todos.add(title)).pipe(
      Effect.matchEffect({
        onSuccess: (todo) => Console.log(`Added “${todo.title}”.`),
        onFailure: (error) =>
          Effect.gen(function* () {
            yield* Console.error(`It was not added: ${whyRefused(error)}.`);
            yield* Effect.ignore((yield* Accounts).check);
            process.exitCode = 1;
          }),
      }),
      Effect.provide(services),
    ),
).pipe(Command.withDescription('Adds a todo'));

export const todos = Command.make('todos', {}, () => live).pipe(
  Command.withDescription('Signs you in, and shows your todos as they change'),
  Command.withSubcommands([add]),
);
