import { Arbitrary, Data, Effect, Option, Result, Schema } from 'effect';
import {
  findNestedESchemas,
  inspectESchema,
  type ESchemaIntrospection,
} from '../shared/model/index.js';
import { findNonPortableValue } from '../shared/stored-type/index.js';
import type { AnyEvolvingSchema } from '../shared/model/index.js';

export interface UpgradeCheckOptions {
  /**
   * Generated values per version.
   *
   * Defaults to 100.
   */
  readonly runs?: number;
  /**
   * Chooses the generated values.
   *
   * A fixed default keeps a test deterministic; change it to explore other
   * values.
   */
  readonly seed?: string | number;
}

const DEFAULT_SEED = 'std-toolkit/eschema';

type Stage =
  | 'upgrade'
  | 'identity'
  | 'unchanged'
  | 'save'
  | 'stable'
  | 'adoption';

/** A schema to check, and the value paths an upgrade must leave as they were. */
export interface UpgradeRoot {
  readonly schema: AnyEvolvingSchema;
  readonly unchanged?: readonly string[];
}

const valueAt = (value: unknown, path: string): unknown => {
  let current = value;
  for (const segment of path.split('.')) {
    if (current === null || typeof current !== 'object') return undefined;
    if (!Object.hasOwn(current, segment)) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
};

class UpgradeFailure extends Data.TaggedError('UpgradeFailure')<{
  readonly stage: Stage;
  readonly message: string;
}> {}

interface StoredRow {
  readonly value: unknown;
  readonly stored: unknown;
}

const messageOf = (error: unknown): string => {
  const messages: string[] = [];
  let current: unknown = error;
  while (
    current !== null &&
    typeof current === 'object' &&
    messages.length < 5
  ) {
    const { message, cause } = current as {
      message?: unknown;
      cause?: unknown;
    };
    if (typeof message === 'string' && message !== '') messages.push(message);
    current = cause;
  }
  return messages.length === 0 ? String(error) : messages.join(': ');
};

const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

const canonical = (value: unknown): string =>
  JSON.stringify(json(value) ?? null, (_, nested: unknown) =>
    nested !== null && typeof nested === 'object' && !Array.isArray(nested)
      ? Object.fromEntries(
          Object.entries(nested).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : nested,
  );

const stamp = (
  kind: ESchemaIntrospection['kind'],
  version: string,
  encoded: unknown,
): unknown =>
  kind === 'value'
    ? { _v: version, _value: encoded }
    : { ...(encoded as object), _v: version };

const storedRows = (
  introspection: ESchemaIntrospection,
  index: number,
): Arbitrary.Arbitrary<StoredRow> => {
  const { kind, evolutions } = introspection;
  const { version } = evolutions[index]!;
  const schema = evolutions[index]!.schema as Schema.Codec<unknown, unknown>;
  const encode = Schema.encodeOption(schema);
  return Arbitrary.schema(Schema.toType(schema)).pipe(
    Arbitrary.filterMap((value: unknown) => {
      const encoded = encode(value);
      if (Option.isNone(encoded)) return Result.fail(value);
      const stored = stamp(kind, version, encoded.value);
      return findNonPortableValue(stored) === undefined
        ? Result.succeed({ value, stored })
        : Result.fail(value);
    }),
  );
};

const upgrades =
  (
    eschema: AnyEvolvingSchema,
    introspection: ESchemaIntrospection,
    index: number,
    unchanged: readonly string[],
  ) =>
  ({ value, stored }: StoredRow) =>
    Effect.gen(function* () {
      const codec = eschema.schema as Schema.Codec<unknown, unknown>;
      const decode = Schema.decodeUnknownEffect(codec);
      const encode = Schema.encodeEffect(codec);
      const step = <A, E>(stage: Stage, effect: Effect.Effect<A, E>) =>
        effect.pipe(
          Effect.mapError(
            (error) => new UpgradeFailure({ stage, message: messageOf(error) }),
          ),
        );

      const latest = yield* step('upgrade', decode(json(stored)));
      const { idField } = introspection;
      if (idField !== null) {
        const before = (value as Record<string, unknown>)[idField];
        const after = (latest as Record<string, unknown>)[idField];
        if (before !== after) {
          return yield* new UpgradeFailure({
            stage: 'identity',
            message: `${idField} changed from ${JSON.stringify(before)} to ${JSON.stringify(after)}`,
          });
        }
      }
      for (const path of unchanged) {
        const before = valueAt(value, path);
        const after = valueAt(latest, path);
        if (before !== undefined && canonical(before) !== canonical(after)) {
          return yield* new UpgradeFailure({
            stage: 'unchanged',
            message: `${path} changed from ${JSON.stringify(before)} to ${JSON.stringify(after)}`,
          });
        }
      }
      const saved = json(yield* step('save', encode(latest)));
      const again = json(
        yield* step('stable', decode(saved).pipe(Effect.flatMap(encode))),
      );
      if (JSON.stringify(again) !== JSON.stringify(saved)) {
        return yield* new UpgradeFailure({
          stage: 'stable',
          message: `saving and reading again gave ${JSON.stringify(again)}, not ${JSON.stringify(saved)}`,
        });
      }
      if (introspection.kind === 'value' && index === 0) {
        const raw = (stored as { readonly _value: unknown })._value;
        yield* step('adoption', decode(json(raw)));
      }
      return true;
    });

const reachable = (roots: readonly UpgradeRoot[]): readonly UpgradeRoot[] => {
  const found = new Map<object, string[]>();
  const pending: object[] = [];
  for (const { schema, unchanged = [] } of roots) {
    const paths = found.get(schema);
    if (paths === undefined) {
      found.set(schema, [...unchanged]);
      pending.push(schema);
    } else {
      paths.push(...unchanged.filter((path) => !paths.includes(path)));
    }
  }
  while (pending.length > 0) {
    const next = pending.shift()!;
    for (const { schema } of inspectESchema(next).evolutions) {
      for (const { eschema } of findNestedESchemas(schema.ast)) {
        if (!found.has(eschema)) {
          found.set(eschema, []);
          pending.push(eschema);
        }
      }
    }
  }
  return [...found].map(([schema, unchanged]) => ({
    schema: schema as AnyEvolvingSchema,
    unchanged,
  }));
};

const checkVersion = (
  eschema: AnyEvolvingSchema,
  introspection: ESchemaIntrospection,
  index: number,
  unchanged: readonly string[],
  options: UpgradeCheckOptions,
): Effect.Effect<string | undefined> => {
  const { name, evolutions } = introspection;
  const version = evolutions[index]!.version;
  const latest = evolutions.at(-1)!.version;
  const label =
    version === latest
      ? `${name} ${version}`
      : `${name} ${version} → ${latest}`;
  let rows: Arbitrary.Arbitrary<StoredRow>;
  try {
    rows = storedRows(introspection, index);
  } catch (cause) {
    return Effect.succeed(
      `${label}: values could not be generated: ${messageOf(cause)}`,
    );
  }
  return Arbitrary.checkEffect(
    rows,
    upgrades(eschema, introspection, index, unchanged),
    {
      runs: options.runs ?? 100,
      seed: options.seed ?? DEFAULT_SEED,
    },
  ).pipe(
    Effect.map((result) => {
      switch (result._tag) {
        case 'Passed':
          return undefined;
        case 'Falsified': {
          const failure =
            result.failure._tag === 'PropertyError'
              ? (result.failure.error as UpgradeFailure)
              : new UpgradeFailure({
                  stage: 'upgrade',
                  message: 'the property returned false',
                });
          return [
            `${label}: ${failure.stage} failed: ${failure.message}`,
            `  stored row: ${JSON.stringify(result.shrunkInput.stored)}`,
          ].join('\n');
        }
        case 'Exhausted':
          return `${label}: too few storable values were generated (${result.discards} discarded); a check or conversion rejects most of them`;
        case 'ReplayMismatch':
          return `${label}: replay mismatch (${result.reason})`;
      }
    }),
  );
};

/**
 * Every stored version that has a row it cannot upgrade, with its smallest
 * failing row.
 *
 * It looks at every root and every ESchema they nest, and is empty when all
 * upgrade.
 */
export const findUpgradeFailures = (
  roots: readonly UpgradeRoot[],
  options: UpgradeCheckOptions = {},
): Effect.Effect<readonly string[]> =>
  Effect.forEach(reachable(roots), ({ schema, unchanged = [] }) => {
    const introspection = inspectESchema(schema);
    return Effect.forEach(introspection.evolutions, (_, index) =>
      checkVersion(schema, introspection, index, unchanged, options),
    );
  }).pipe(
    Effect.map((failures) =>
      failures.flat().filter((line) => line !== undefined),
    ),
  );

/**
 * Checks that every row an older version of `schema` can have stored still
 * reads.
 *
 * It makes rows of every version, and of every ESchema it nests. Each must
 * read as the latest value, keep its id and every `unchanged` path, and save
 * again unchanged. Otherwise it rejects, with the smallest failing row of each
 * version. Works in any test runner.
 */
export async function expectUpgradable(
  schema: AnyEvolvingSchema,
  options: UpgradeCheckOptions & {
    /** Value paths, such as `boardId`, that no migration may change. */
    readonly unchanged?: readonly string[];
  } = {},
): Promise<void> {
  const { unchanged, ...check } = options;
  const report = await Effect.runPromise(
    findUpgradeFailures(
      [{ schema, ...(unchanged === undefined ? {} : { unchanged }) }],
      check,
    ),
  );
  if (report.length > 0) {
    throw new Error(
      [
        `${schema.name} has stored versions that do not upgrade:`,
        '',
        ...report,
      ].join('\n'),
    );
  }
}
