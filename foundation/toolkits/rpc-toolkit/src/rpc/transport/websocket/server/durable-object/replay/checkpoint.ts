import { Context, Effect, Option, Schema } from 'effect';

export interface StreamCheckpointService {
  readonly get: <S extends Schema.Top = typeof Schema.Unknown>(
    schema?: S,
  ) => Effect.Effect<
    Option.Option<S['Type']>,
    Schema.SchemaError,
    S['DecodingServices']
  >;
  readonly put: <S extends Schema.Top = typeof Schema.Unknown>(
    value: S['Type'],
    schema?: S,
  ) => Effect.Effect<void, Schema.SchemaError, S['EncodingServices']>;
  readonly clear: Effect.Effect<void>;
}

export const makeStreamCheckpoint = (options: {
  readonly get: Effect.Effect<Option.Option<unknown>>;
  readonly put: (value: unknown) => Effect.Effect<void>;
  readonly clear: Effect.Effect<void>;
}): StreamCheckpointService => ({
  get: <S extends Schema.Top = typeof Schema.Unknown>(schema?: S) =>
    Effect.flatMap(options.get, (value) =>
      Option.isNone(value)
        ? Effect.succeed(Option.none())
        : Schema.decodeUnknownEffect(schema ?? Schema.Unknown)(
            value.value,
          ).pipe(Effect.map(Option.some)),
    ),
  put: <S extends Schema.Top = typeof Schema.Unknown>(
    value: S['Type'],
    schema?: S,
  ) =>
    Schema.encodeUnknownEffect(schema ?? Schema.Unknown)(value).pipe(
      Effect.tap(options.put),
      Effect.asVoid,
    ),
  clear: options.clear,
});

export const forgetfulCheckpoint: StreamCheckpointService =
  /*#__PURE__*/ makeStreamCheckpoint({
    get: Effect.succeedNone,
    put: () => Effect.void,
    clear: Effect.void,
  });

export const CheckpointStorage =
  /*#__PURE__*/ Context.Reference<StreamCheckpointService>(
    '@pkishorez/effect-cloudflare/StreamCheckpoint',
    { defaultValue: () => forgetfulCheckpoint },
  );

/**
 * This stream's checkpoint, which survives hibernation, for use inside a
 * streaming handler.
 *
 * One schema is for both reads and writes. On other Transports it remembers
 * nothing: `get` finds `None`, and `put` and `clear` do nothing.
 */
export const checkpoint = <S extends Schema.Top>(schema: S) =>
  Effect.map(CheckpointStorage, (storage) => ({
    get: () => storage.get(schema),
    put: (value: S['Type']) => storage.put(value, schema),
    clear: storage.clear,
  }));
