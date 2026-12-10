import { Effect, Queue, Schema, Stream, SynchronizedRef } from 'effect';
import { EntityMetaSchema, nextUlid } from '../../../core/index.js';
import type { AnyEntityESchema } from '../../../eschema/index.js';
import type { Pulled, Strategy } from '../define/index.js';
import { cover, type Slice } from './coverage.js';
import {
  oldestOf,
  readForward,
  samePosition,
  settledOf,
  type ForwardOptions,
  type Wire,
} from './forward.js';

/*
 * The built-in Strategies. A Strategy is how one scope of a Collection reads
 * the Backend for one Key, resuming from its saved cursor. It knows nothing
 * of the Store: it yields Entities, in the encoded form the Backend sends
 * them, with the cursor that follows them, and sync keeps each yield in one
 * write. Cursors hold encoded Entities too, so they never need a migration.
 */

/** An Entity in encoded form, as a cursor keeps it. */
const WireSchema: Schema.Codec<Wire, unknown> = Schema.Struct({
  value: Schema.Unknown,
  meta: EntityMetaSchema,
});

type OldToNewState = { readonly cursor: Wire | null };

/**
 * Reads the Backend from the oldest change forward and keeps the newest
 * Entity read as its cursor, or, with a Settle Window, the newest one older
 * than it.
 */
const oldToNew = <K, R = never>(
  options: ForwardOptions<K, R>,
): Strategy<K, OldToNewState, R> => ({
  name: 'old-to-new',
  state: Schema.Struct({ cursor: Schema.NullOr(WireSchema) }),
  initial: { cursor: null },
  run: ({ key, state }) => {
    const settle = settledOf(options.settleWindow);
    let saved = state.cursor;
    return readForward(options, key, () => saved).pipe(
      Stream.map((batch) => {
        const settled = settle(batch);
        if (settled && (saved === null || settled.meta._u >= saved.meta._u))
          saved = settled;
        return { entities: batch, state: { cursor: saved } };
      }),
    );
  },
});

type NewToOldState = {
  readonly slices: ReadonlyArray<Slice>;
  readonly reachedOldest: boolean;
};

export type NewToOldOptions<K, R> = ForwardOptions<K, R> & {
  /** The page just older than `before`, newest first; `before: null` is the newest page. */
  readonly fetchOlder: (input: {
    readonly key: K;
    readonly before: Wire | null;
  }) => Effect.Effect<ReadonlyArray<Wire>, unknown, R>;
};

/**
 * Shows the newest Entities first on every open, then fills in older ones
 * while reading forward keeps the top fresh. Its cursor is the stretches read
 * so far; they merge into one as the gaps between them close. A Settle
 * Window holds the top back as `oldToNew` holds its cursor.
 */
const newToOld = <K, R = never>(
  options: NewToOldOptions<K, R>,
): Strategy<K, NewToOldState, R> => ({
  name: 'new-to-old',
  state: Schema.Struct({
    slices: Schema.Array(Schema.Struct({ low: WireSchema, high: WireSchema })),
    reachedOldest: Schema.Boolean,
  }),
  initial: { slices: [], reachedOldest: false },
  run: ({ key, state }) =>
    Stream.callback<Pulled<NewToOldState>, unknown, R>((queue) =>
      Effect.gen(function* () {
        const settle = settledOf(options.settleWindow);
        const ref = yield* SynchronizedRef.make(state);
        // Every change of state and its yield happen in one step, so the
        // yields arrive in the order the state changed.
        const commit = (
          entities: ReadonlyArray<Wire>,
          change: (current: NewToOldState) => NewToOldState,
        ) =>
          SynchronizedRef.modifyEffect(ref, (current) => {
            const next = change(current);
            return Queue.offer(queue, { entities, state: next }).pipe(
              Effect.as([next, next] as const),
            );
          });
        const top = (current: NewToOldState) => current.slices.at(-1);

        // The newest page first, on every open. Above the saved top it is a
        // slice of its own; walking back closes the hole between them.
        // With a Settle Window its top is held back as forward reads are,
        // or to its oldest Entity while the whole page is still settling.
        const page = yield* options.fetchOlder({ key, before: null });
        if (page.length > 0) {
          const high = settle(page) ?? page.at(-1)!;
          yield* commit(page, (s) => ({
            ...s,
            reachedOldest: s.reachedOldest && s.slices.length > 0,
            slices: cover(s.slices, { low: page.at(-1)!, high }),
          }));
        } else if (state.slices.length === 0)
          yield* commit([], (s) => ({ ...s, reachedOldest: true }));
        // Nothing newer than what is kept: still an answer.
        else yield* commit([], (s) => s);

        // Walks down from the top slice until it meets the one below, then
        // from the bottom until the Backend has nothing older.
        const backward = Effect.gen(function* () {
          while (true) {
            const { slices, reachedOldest } = yield* SynchronizedRef.get(ref);
            const upper = slices.at(-1);
            const lower = slices.at(-2);
            if (upper === undefined) return;
            if (lower === undefined && reachedOldest) return;
            const page = yield* options.fetchOlder({ key, before: upper.low });
            if (page.length === 0) {
              yield* commit([], (s) => {
                const upper = s.slices.at(-1)!;
                const lower = s.slices.at(-2);
                return lower === undefined
                  ? { ...s, reachedOldest: true }
                  : {
                      ...s,
                      slices: [
                        ...s.slices.slice(0, -2),
                        { low: lower.low, high: upper.high },
                      ],
                    };
              });
              continue;
            }
            const floor = page.at(-1)!;
            if (
              floor.meta._u > upper.low.meta._u ||
              samePosition(floor, upper.low)
            )
              return;
            yield* commit(page, (s) => {
              const upper = s.slices.at(-1)!;
              const lower = s.slices.at(-2);
              return {
                ...s,
                slices:
                  lower !== undefined &&
                  (floor.meta._u < lower.high.meta._u ||
                    page.some((entity) => samePosition(entity, lower.high)))
                    ? [
                        ...s.slices.slice(0, -2),
                        { low: lower.low, high: upper.high },
                      ]
                    : [
                        ...s.slices.slice(0, -1),
                        { low: floor, high: upper.high },
                      ],
              };
            });
          }
        });

        const forward = readForward(
          options,
          key,
          () => top(SynchronizedRef.getUnsafe(ref))?.high ?? null,
        ).pipe(
          Stream.runForEach((batch) =>
            commit(batch, (s) => {
              if (batch.length === 0) return s;
              const upper = top(s);
              const settled = settle(batch);
              if (settled === null) return s;
              if (upper === undefined)
                return {
                  ...s,
                  slices: [{ low: oldestOf(batch), high: settled }],
                };
              if (settled.meta._u < upper.high.meta._u) return s;
              return {
                ...s,
                slices: cover(s.slices, { low: upper.high, high: settled }),
              };
            }),
          ),
        );

        yield* Effect.all([backward, forward], {
          concurrency: 'unbounded',
          discard: true,
        });
      }).pipe(
        Effect.matchCauseEffect({
          onFailure: (cause) => Queue.failCause(queue, cause),
          onSuccess: () => Queue.end(queue),
        }),
      ),
    ),
});

type WholeListState = { readonly seen: Readonly<Record<string, string>> };

export type WholeListOptions<K, S extends AnyEntityESchema, R> = {
  /** The Collection's ESchema: it encodes each row and names its id. */
  readonly schema: S;
  /** Every answer is the whole list, as the Collection's rows. */
  readonly read: (input: {
    readonly key: K;
  }) => Stream.Stream<ReadonlyArray<S['Type']>, unknown, R>;
};

/**
 * For a Backend that answers with the whole list each time and no cursor,
 * such as a list of Computers or a stream of a Computer's rows. Each answer
 * yields only what changed since the last: rows new or different, and rows
 * gone from the list, as deleted. It stamps each with a new `_u`. Its state
 * is each row's encoded value by id, so an equal list writes nothing, a
 * reload compares against what was last kept, and a deleted row carries the
 * value it last had.
 */
const wholeList = <K, S extends AnyEntityESchema, R = never>(
  options: WholeListOptions<K, S, R>,
): Strategy<K, WholeListState, R> => {
  const { schema } = options;
  const encode = Schema.encodeEffect(schema.entity as Schema.Codec<any, Wire>);
  const wire = (value: unknown, _v: string, _d: boolean) =>
    Effect.flatMap(nextUlid, (_u) =>
      encode({ value, meta: { _e: schema.name, _v, _u, _d } }),
    );
  // A row is the same when its version and encoded value are.
  const signatureOf = (entity: Wire) =>
    JSON.stringify({ _v: entity.meta._v, value: entity.value });
  const deleted = (signature: string) =>
    Effect.map(nextUlid, (_u): Wire => {
      const { _v, value } = JSON.parse(signature) as {
        readonly _v: string;
        readonly value: unknown;
      };
      return { value, meta: { _e: schema.name, _v, _u, _d: true } };
    });
  return {
    name: 'whole-list',
    state: Schema.Struct({
      seen: Schema.Record(Schema.String, Schema.String),
    }),
    initial: { seen: {} },
    run: ({ key, state }) => {
      let seen = state.seen;
      return options.read({ key }).pipe(
        Stream.mapEffect((rows) =>
          Effect.gen(function* () {
            const next: Record<string, string> = {};
            const entities: Wire[] = [];
            for (const row of rows) {
              const entity = yield* wire(row, schema.latestVersion, false);
              const id = String(
                (row as Record<string, unknown>)[schema.idField],
              );
              const signature = signatureOf(entity);
              next[id] = signature;
              if (seen[id] !== signature) entities.push(entity);
            }
            for (const [id, signature] of Object.entries(seen))
              if (!(id in next)) entities.push(yield* deleted(signature));
            seen = next;
            return { entities, state: { seen } };
          }),
        ),
      );
    },
  };
};

export { oldToNew, newToOld, wholeList };
export type { ForwardOptions, Wire };
