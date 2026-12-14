import { Command } from '@kestack/kabuki';
import { Effect, Schema, Stream } from 'effect';
import type { ReadData, ReadFollow, ReplicaResult } from '../contract/index.js';

type Codec<T> = Schema.Codec<T, unknown, never, never>;

const command = <Args, Out, E, R>(
  name: string,
  run: (args: Args) => Effect.Effect<Out, E, R>,
): ((args: Args) => Command<Out | void, R>) =>
  Command.make(name, {
    args: Schema.Unknown as unknown as Codec<Args>,
    run: (args: Args) =>
      run(args).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning(`[@kestack/replica-toolkit] ${name} failed`, cause),
        ),
      ),
  });

const data = <A, E>(schema: Codec<ReplicaResult<A, E>>): ReadData<A, E> => ({
  schema,
  initial: { _tag: 'Pending' },
});

const follow = <Held, Args, A, E, R>(
  args: (held: Held) => Args,
  results: (args: Args) => Stream.Stream<ReplicaResult<A, E>, never, R>,
): ReadFollow<Held, Args, A, E, R> => ({
  args,
  read: ({ args: given, set }) => Stream.runForEach(results(given), set),
});

export const kabuki = { command, data, follow };
