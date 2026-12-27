import { Context, Effect, Equal, Layer, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { AppUpdate } from '../../connect/index.ts';
import { ConnectUi, latest, refused } from '../connect-ui.ts';

export type { AppUpdate };

export class Updates extends Context.Service<
  Updates,
  {
    /** The update that waits for this App, or `null` for none, now and after each change. */
    readonly changes: Stream.Stream<AppUpdate | null>;
    /** Updates Connect and every App, on every Computer. */
    readonly start: Effect.Effect<void>;
  }
>()('ConnectSdk/ui/Updates') {
  /** The Shape's `data` entry. */
  static readonly data = {
    schema: Schema.NullOr(AppUpdate),
    initial: null,
  };

  /** The build's `data` entry. */
  static readonly read = () => ({
    read: ({
      set,
    }: {
      readonly set: (value: AppUpdate | null) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Updates, ({ changes }) => Stream.runForEach(changes, set)),
  });

  /** The Command an Update asks for when the User pressed Update. */
  static readonly start = Command.make('Updates.start', {
    args: {},
    run: () => Effect.flatMap(Updates, ({ start }) => start),
  });
}

export const updatesLayer = Layer.effect(
  Updates,
  Effect.gen(function* () {
    const connectUi = yield* ConnectUi;
    const told = yield* latest(
      Stream.map(connectUi['Release.Watch'](), ({ update }) => update),
      null,
    );
    return {
      changes: Stream.changesWith(told, (left, right) =>
        Equal.equals(left, right),
      ),
      start: connectUi['Release.Update']().pipe(
        Effect.mapError(refused),
        Effect.catch(({ why }) =>
          Effect.logWarning('Connect did not start the update', why),
        ),
      ),
    };
  }),
);
