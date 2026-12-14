import { Effect, Schema } from 'effect';
import { RUN } from './definition/index.ts';
import { structOf } from './schemas.ts';
import type { Codec, StructOf, StructWritten } from './schemas.ts';

/**
 * An errand an Update asks for, as `Command.make` makes it: its name and args,
 * and the Effect that ends with at most one Message, Sent to its Instance.
 *
 * Nothing stops it but its Instance stopping; work that must be stopped, show
 * progress or survive a stop is a Worker.
 */
export interface Command<Out, Ids = never> {
  readonly name: string;
  readonly args: unknown;
  readonly [RUN]: Effect.Effect<Out, never, Ids>;
}

const checkerOf = (name: string, schema: Codec<unknown> | undefined) => {
  if (!schema) return () => {};
  const decode = Schema.decodeUnknownSync(Schema.toType(schema));
  return (args: unknown) => {
    try {
      decode(args);
    } catch (error) {
      throw new TypeError(
        `[@kestack/kabuki] Command ${name}: its args do not match their Schema\n${(error as Error).message}`,
      );
    }
  };
};

const make: {
  <const W extends StructWritten, Out, Ids = never>(
    name: string,
    options: {
      readonly args: W;
      readonly run: (args: StructOf<W>) => Effect.Effect<Out, never, Ids>;
    },
  ): (args: StructOf<W>) => Command<Out, Ids>;
  <Out, Ids = never>(
    name: string,
    options: {
      readonly args?: never;
      readonly run: () => Effect.Effect<Out, never, Ids>;
    },
  ): () => Command<Out, Ids>;
} = (
  name: string,
  options: {
    readonly args?: StructWritten;
    readonly run: (args?: unknown) => Effect.Effect<unknown, never, unknown>;
  },
) => {
  const check = checkerOf(name, structOf(options.args));
  return (args?: unknown) =>
    Object.defineProperty({ name, args }, RUN, {
      value: Effect.suspend(() => {
        check(args);
        return options.run(args);
      }),
    }) as Command<unknown, unknown>;
};

/**
 * An errand an Update asks for.
 *
 * `make` takes its name, the Schema of its args and the Effect it runs from
 * them, and gives what an Update calls with the args:
 * `{ command: Search({ query }) }`.
 */
export const Command = { make };
