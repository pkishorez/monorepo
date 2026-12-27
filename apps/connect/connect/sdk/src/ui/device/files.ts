import { Context, Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { KeptFile } from '../../connect/index.ts';
import type { FileName } from '../../connect/index.ts';
import { fileUrl, Refused } from '../../app-contract/index.ts';
import { ConnectUi, latest, refused, ToldComputers } from '../connect-ui.ts';

const isFile =
  ({ computerId, path }: FileName) =>
  (file: KeptFile) =>
    file.computerId === computerId && file.path === path;

const now = <A>(changes: Stream.Stream<A>) =>
  Effect.flatMap(Stream.runHead(changes), Effect.fromOption).pipe(Effect.orDie);

export class Files extends Context.Service<
  Files,
  {
    /** The files kept on this device or on their way, now and after each change. */
    readonly kept: Stream.Stream<ReadonlyArray<KeptFile>>;
    /** Keeps a file on this device, for when its Computer is away. */
    readonly keep: (
      file: FileName & { readonly title: string },
    ) => Effect.Effect<void, Refused>;
    /** Takes a kept file off this device. */
    readonly forget: (file: FileName) => Effect.Effect<void, Refused>;
    /**
     * An address for a file, for a `<video>` or an `<img>`, until its Scope
     * closes: the kept file, else the one on its Computer.
     */
    readonly open: (
      file: FileName,
    ) => Effect.Effect<string, Refused, Scope.Scope>;
  }
>()('ConnectSdk/ui/Files') {
  /** The Shape's `data` entry of the kept files: `null` until Connect answers. */
  static readonly data = {
    schema: Schema.NullOr(Schema.Array(KeptFile)),
    initial: null,
  };

  /** The build's `data` entry. */
  static readonly read = () => ({
    read: ({
      set,
    }: {
      readonly set: (
        value: ReadonlyArray<KeptFile> | null,
      ) => Effect.Effect<void>;
    }) => Effect.flatMap(Files, ({ kept }) => Stream.runForEach(kept, set)),
  });
}

export const filesLayer = Layer.effect(
  Files,
  Effect.gen(function* () {
    const connectUi = yield* ConnectUi;
    const told = yield* ToldComputers;
    const kept = yield* latest(
      Stream.map(connectUi['Files.Watch'](), ({ files }) => files),
      [],
    );
    const openKept = ({ computerId, path }: FileName) =>
      Effect.acquireRelease(
        connectUi['Files.Open']({ computerId, path }).pipe(
          Effect.mapError(refused),
          Effect.map(({ file }) => URL.createObjectURL(file)),
        ),
        (url) => Effect.sync(() => URL.revokeObjectURL(url)),
      );
    return {
      kept,
      keep: ({ computerId, path, title }) =>
        connectUi['Files.Keep']({ computerId, path, title }).pipe(
          Effect.mapError(refused),
        ),
      forget: ({ computerId, path }) =>
        connectUi['Files.Forget']({ computerId, path }).pipe(
          Effect.mapError(refused),
        ),
      open: (file) =>
        Effect.gen(function* () {
          const files = yield* now(kept);
          if (files.find(isFile(file))?.status._tag === 'Kept')
            return yield* openKept(file);
          const computers = yield* now(told);
          const computer = computers.find(
            ({ computerId }) => computerId === file.computerId,
          );
          const server = computer?.server ?? null;
          return server === null
            ? yield* new Refused({
                why: `${computer?.name ?? 'Its Computer'} cannot be reached, and this file is not kept on this device`,
              })
            : fileUrl(server, file.path);
        }),
    };
  }),
);
