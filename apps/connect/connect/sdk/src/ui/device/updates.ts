import { Context, Effect, Equal, Layer, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { AppRelease } from '../../connect/index.ts';
import { ConnectUi, latest, refused } from '../connect-ui.ts';

export type { AppRelease };

const UNKNOWN: AppRelease = { update: null };

export class Updates extends Context.Service<
  Updates,
  {
    /** How this App stands, now and after each change: when it was released, and the update that waits. */
    readonly changes: Stream.Stream<AppRelease>;
    /** Asks Cloud again whether an update waits. */
    readonly check: Effect.Effect<void>;
    /** Updates this App alone, on every Computer, or builds a Local App again from its folder. */
    readonly start: Effect.Effect<void>;
    /** Ends the build of a Local App that is under way. */
    readonly stop: Effect.Effect<void>;
  }
>()('ConnectSdk/ui/Updates') {
  /** The Shape's `data` entry. */
  static readonly data = { schema: AppRelease, initial: UNKNOWN };

  /** The build's `data` entry. */
  static readonly read = () => ({
    read: ({
      set,
    }: {
      readonly set: (value: AppRelease) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Updates, ({ changes }) => Stream.runForEach(changes, set)),
  });

  /** The Command an Update asks for when the User pressed Check for updates. */
  static readonly check = Command.make('Updates.check', {
    args: {},
    run: () => Effect.flatMap(Updates, ({ check }) => check),
  });

  /** The Command an Update asks for when the User pressed Update. */
  static readonly start = Command.make('Updates.start', {
    args: {},
    run: () => Effect.flatMap(Updates, ({ start }) => start),
  });

  /** The Command an Update asks for when the User pressed Stop on a build. */
  static readonly stop = Command.make('Updates.stop', {
    args: {},
    run: () => Effect.flatMap(Updates, ({ stop }) => stop),
  });
}

export const updatesLayer = Layer.effect(
  Updates,
  Effect.gen(function* () {
    const connectUi = yield* ConnectUi;
    const told = yield* latest(connectUi['Release.Watch'](), UNKNOWN);
    return {
      changes: Stream.changesWith(told, (left, right) =>
        Equal.equals(left, right),
      ),
      check: connectUi['Release.Check']().pipe(
        Effect.mapError(refused),
        Effect.catch(({ why }) =>
          Effect.logWarning('Connect did not check for updates', why),
        ),
      ),
      start: connectUi['Release.Update']().pipe(
        Effect.mapError(refused),
        Effect.catch(({ why }) =>
          Effect.logWarning('Connect did not start the update', why),
        ),
      ),
      stop: connectUi['Release.StopBuild']().pipe(
        Effect.mapError(refused),
        Effect.catch(({ why }) =>
          Effect.logWarning('Connect did not stop the build', why),
        ),
      ),
    };
  }),
);
