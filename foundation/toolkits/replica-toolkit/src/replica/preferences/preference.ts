import { Effect, Option, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import type { Command } from '@kestack/kabuki';
import type {
  ReplicaResult,
  ReplicaStorage,
  ReplicaStorageError,
  Requiring,
} from '../../contract/index.js';

export interface KeptPreference {
  readonly name: string;
  readonly value: unknown;
}

export interface PreferenceOptions<A> {
  readonly schema: Schema.Codec<A, unknown, never, never>;
  readonly default: NoInfer<A>;
}

export interface PreferenceNeeds<Id, Services> extends Requiring<Services> {
  readonly layer: Layer.Layer<Id, never, ReplicaStorage>;
  readonly kept: (
    name: string,
  ) => Stream.Stream<ReplicaResult<KeptPreference | null, unknown>, never, Id>;
  readonly keep: (
    preference: KeptPreference,
  ) => Effect.Effect<void, ReplicaStorageError, Id>;
  readonly command: <Args, Out, E, R>(
    name: string,
    run: (args: Args) => Effect.Effect<Out, E, R>,
  ) => (args: Args) => Command<Out | void, R>;
}

export interface PreferenceDef<
  Name extends string,
  A,
  Id,
  Services,
> extends Requiring<Services> {
  readonly name: Name;
  readonly layer: Layer.Layer<Id, never, ReplicaStorage>;
  readonly data: {
    readonly schema: Schema.Codec<A, unknown, never, never>;
    readonly initial: A;
  };
  readonly read: () => {
    readonly args: () => object;
    readonly read: (given: {
      readonly set: (value: A) => Effect.Effect<void>;
    }) => Effect.Effect<void, never, Id>;
  };
  readonly set: (value: A) => Command<void, Id>;
  readonly effect: {
    readonly stream: Stream.Stream<A, never, Id>;
    readonly snapshot: Effect.Effect<A, never, Id>;
    readonly set: (value: A) => Effect.Effect<void, ReplicaStorageError, Id>;
  };
}

export const makePreference =
  <Id, Services>(needs: PreferenceNeeds<Id, Services>) =>
  <const Name extends string, A>(
    name: Name,
    options: PreferenceOptions<A>,
  ): PreferenceDef<Name, A, Id, Services> => {
    const encode = Schema.encodeSync(options.schema);
    const decode = Schema.decodeUnknownOption(options.schema);
    const isSame = Schema.toEquivalence(options.schema);

    const valueOf = (kept: KeptPreference | null) =>
      kept === null
        ? options.default
        : Option.getOrElse(decode(kept.value), () => options.default);

    const stream = needs.kept(name).pipe(
      Stream.filter((result) => result._tag !== 'Pending'),
      Stream.map(({ value }) => valueOf(value)),
      Stream.changesWith(isSame),
    );

    const snapshot = Effect.map(
      Stream.runHead(stream),
      Option.getOrElse(() => options.default),
    );

    const set = (value: A) =>
      Effect.suspend(() => needs.keep({ name, value: encode(value) }));

    return {
      name,
      services: needs.services,
      layer: needs.layer,
      data: { schema: options.schema, initial: options.default },
      read: () => ({
        args: () => ({}),
        read: ({ set: show }) => Stream.runForEach(stream, show),
      }),
      set: needs.command(`${name}.set`, set),
      effect: { stream, snapshot, set },
    };
  };
