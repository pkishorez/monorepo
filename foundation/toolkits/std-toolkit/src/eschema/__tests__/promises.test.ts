import {
  ESchema,
  EntityESchema,
  ValueESchema,
  findOutdatedVersion,
} from '@kestack/std-toolkit/eschema';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { Effect, Schema } from 'effect';
import { describe } from 'vitest';
import { check, promise } from '../../core/__tests__/promise.ts';

describe('a field that cannot be saved as json is refused', () => {
  const refusal = (build: () => unknown) =>
    Effect.sync(() => {
      try {
        build();
        return { refused: false, message: null };
      } catch (error) {
        return { refused: true, message: String(error) };
      }
    });

  promise({
    title:
      'A field that cannot be saved as plain JSON is refused when you define the shape',
    description:
      '`Schema.Date` stores a Date object and `Schema.Number` allows NaN and Infinity, which JSON turns into null; `Schema.DateFromString` and `Schema.Finite` are accepted.',
    prepare: Effect.gen(function* () {
      const accepted = yield* refusal(() =>
        EntityESchema.make('Task', 'taskId', {
          dueAt: Schema.DateFromString,
          hours: Schema.Finite,
        }).build(),
      );
      yield* check('DateFromString and Finite are accepted', !accepted.refused);
      return { accepted };
    }),
    act: () =>
      Effect.gen(function* () {
        const date = yield* refusal(() =>
          EntityESchema.make('Task', 'taskId', { dueAt: Schema.Date }).build(),
        );
        const bigint = yield* refusal(() =>
          EntityESchema.make('Task', 'taskId', {
            estimate: Schema.BigInt,
          }).build(),
        );
        const number = yield* refusal(() =>
          EntityESchema.make('Task', 'taskId', {
            hours: Schema.Number,
          }).build(),
        );
        return { date, bigint, number };
      }),
    verify: ({ date, bigint, number }) =>
      Effect.gen(function* () {
        yield* check(
          'Schema.Date is refused, naming the field',
          date.refused && date.message?.includes('dueAt') === true,
        );
        yield* check(
          'Schema.BigInt is refused, naming the field',
          bigint.refused && bigint.message?.includes('estimate') === true,
        );
        yield* check(
          'Schema.Number is refused, naming the field and the fix',
          number.refused &&
            number.message?.includes('hours') === true &&
            number.message.includes('Schema.Finite'),
        );
      }),
  });
});

describe('a tampered versioned value is refused', () => {
  const Theme = ValueESchema.make('Theme', Schema.String).build();

  promise({
    title: 'A versioned value with unexpected keys is refused, not guessed at',
    description:
      'The `_value` key marks an envelope; an envelope carrying more is not guessed at.',
    prepare: Effect.gen(function* () {
      const good = yield* Schema.decodeUnknownEffect(Theme.schema)({
        _v: 'v1',
        _value: 'dark',
      });
      yield* check('a well-formed envelope reads', good === 'dark');
      return { good };
    }),
    act: () =>
      Schema.decodeUnknownEffect(Theme.schema)({
        _v: 'v1',
        _value: 'dark',
        extra: true,
      }).pipe(
        Effect.match({
          onFailure: (error) => ({ refused: true, message: error.message }),
          onSuccess: (value) => ({ refused: false, message: String(value) }),
        }),
      ),
    verify: ({ refused }) =>
      check('the envelope with an extra key is refused', refused),
  });
});

describe('a value from a newer version says it is outdated', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    title: Schema.String,
  }).build();

  promise({
    title: 'A value from a newer version fails as outdated, not as bad data',
    description:
      'An older reader can tell it is out of date instead of mistaking a newer value for corruption.',
    prepare: Effect.gen(function* () {
      const fromTheFuture = {
        _v: 'v2',
        taskId: 't1',
        title: 'Plan',
        priority: 'high',
      };
      yield* check('the reader knows only v1', Task.latestVersion === 'v1');
      return { fromTheFuture };
    }),
    act: ({ fromTheFuture }) =>
      Schema.decodeUnknownEffect(Task.schema)(fromTheFuture).pipe(
        Effect.flip,
        Effect.map((error) => {
          const outdated = findOutdatedVersion(error);
          return {
            outdated:
              outdated === undefined
                ? null
                : {
                    schema: outdated.schema,
                    version: outdated.version,
                    latestVersion: outdated.latestVersion,
                  },
            message: error.message,
          };
        }),
      ),
    verify: ({ outdated }) =>
      Effect.gen(function* () {
        yield* check('the failure is an OutdatedVersion', outdated !== null);
        yield* check(
          'it names the version it met and the latest it knows',
          outdated?.version === 'v2' && outdated.latestVersion === 'v1',
        );
      }),
  });
});

describe('a versioned value inside a row upgrades on its own', () => {
  const Theme = ValueESchema.make('Theme', Schema.String)
    .evolve('v2', Schema.Literals(['light', 'dark']), (text) =>
      text === 'night' ? 'dark' : 'light',
    )
    .build();

  promise({
    title:
      'A versioned value nested in a row upgrades to its latest version on its own',
    description:
      'ValueESchema stores `{ _v, _value }`; a v1 envelope reads as the v2 value and writes back as a v2 envelope.',
    prepare: Effect.gen(function* () {
      const stored = { _v: 'v1', _value: 'night' };
      yield* check('the schema is at v2', Theme.latestVersion === 'v2');
      return { stored };
    }),
    act: ({ stored }) =>
      Effect.gen(function* () {
        const read = yield* Schema.decodeUnknownEffect(Theme.schema)(stored);
        const written = yield* Schema.encodeEffect(Theme.schema)(read);
        return { read, written };
      }),
    verify: ({ read, written }) =>
      Effect.gen(function* () {
        yield* check("'night' migrates to 'dark'", read === 'dark');
        yield* check(
          'it is written back as a v2 envelope',
          written._v === 'v2' && written._value === 'dark',
        );
      }),
  });
});

describe('data saved before versioning reads as v1', () => {
  const Settings = ESchema.make('Settings', {
    theme: Schema.String,
  })
    .evolve('v2', { fontSize: Schema.Finite }, (v1) => ({
      ...v1,
      fontSize: 14,
    }))
    .build();

  promise({
    title: 'Data saved before you adopted versions reads as version 1',
    description:
      'A value with no version stamp is treated as v1 and migrated, so adopting ESchema needs no backfill.',
    prepare: Effect.gen(function* () {
      const legacy = { theme: 'dark' };
      yield* check('the legacy value has no version stamp', !('_v' in legacy));
      return { legacy };
    }),
    act: ({ legacy }) =>
      Schema.decodeUnknownEffect(Settings.schema)(legacy).pipe(
        Effect.map((decoded) => ({ decoded })),
      ),
    verify: ({ decoded }) =>
      check(
        'it decodes as v1 and migrates to v2',
        decoded.theme === 'dark' && decoded.fontSize === 14,
      ),
  });
});

describe('a failing migration fails the read', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    estimate: Schema.String,
  })
    .evolve('v2', { estimate: Schema.Finite }, (v1) => {
      const hours = Number(v1.estimate);
      if (Number.isNaN(hours)) throw new Error(`not a number: ${v1.estimate}`);
      return { ...v1, estimate: hours };
    })
    .build();

  promise({
    title:
      'A migration that throws fails the read instead of returning a guess',
    description:
      'Migrations must be total. When one is not, the decode fails for that value; other values still read.',
    prepare: Effect.gen(function* () {
      const readable = yield* Schema.decodeUnknownEffect(Task.schema)({
        _v: 'v1',
        taskId: 't1',
        estimate: '3',
      });
      yield* check(
        'a value the migration handles reads',
        readable.estimate === 3,
      );
      return { readable };
    }),
    act: () =>
      Schema.decodeUnknownEffect(Task.schema)({
        _v: 'v1',
        taskId: 't2',
        estimate: 'a few hours',
      }).pipe(
        Effect.match({
          onFailure: (error) => ({ failed: true, message: error.message }),
          onSuccess: (value) => ({
            failed: false,
            message: JSON.stringify(value),
          }),
        }),
      ),
    verify: ({ failed }) =>
      check('the value the migration cannot handle fails to decode', failed),
  });
});

describe('a renamed field keeps its value', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    title: Schema.String,
    colour: Schema.String,
  })
    .evolve(
      'v2',
      { colour: null, color: Schema.String },
      ({ colour, ...v1 }) => ({
        ...v1,
        color: colour,
      }),
    )
    .build();

  promise({
    title: 'A renamed field carries its old value forward',
    description:
      'Renaming is a removal plus an addition in one evolve step; the migration moves the value across.',
    prepare: Effect.gen(function* () {
      const v1Value = { _v: 'v1', taskId: 't1', title: 'Plan', colour: 'blue' };
      yield* check('the v1 value uses the old name', 'colour' in v1Value);
      return { v1Value };
    }),
    act: ({ v1Value }) =>
      Effect.gen(function* () {
        const decoded = yield* Schema.decodeUnknownEffect(Task.schema)(v1Value);
        const encoded = yield* Schema.encodeEffect(Task.schema)(decoded);
        return { decoded, encoded };
      }),
    verify: ({ decoded, encoded }) =>
      Effect.gen(function* () {
        yield* check(
          'the value moved to the new name',
          decoded.color === 'blue',
        );
        yield* check(
          'the old name is gone from the decoded value',
          !('colour' in decoded),
        );
        yield* check(
          'the written value only has the new name',
          encoded.color === 'blue' && !('colour' in encoded),
        );
      }),
  });
});

describe('a test catches a migration that moves a row off its key', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { done: Schema.Boolean }, (v1) => ({
      ...v1,
      boardId: v1.boardId.toLowerCase(),
      done: false,
    }))
    .build();

  const outcome = (check: Promise<void>) =>
    Effect.promise(() =>
      check.then(
        () => ({ failed: false, message: '' }),
        (error: Error) => ({ failed: true, message: error.message }),
      ),
    );

  promise({
    title: 'A test catches a migration that moves an old row off its key',
    description:
      'A row is stored under keys read from its value. The table test names each entity’s partition-key paths as `unchanged`, so a migration that rewrites one fails before `get` and `query` silently stop finding the row.',
    prepare: outcome(expectUpgradable(Task)).pipe(
      Effect.tap(({ failed }) =>
        check(
          'without its keys named, the migration looks fine: every row decodes',
          !failed,
        ),
      ),
    ),
    act: () => outcome(expectUpgradable(Task, { unchanged: ['boardId'] })),
    verify: ({ failed, message }) =>
      Effect.gen(function* () {
        yield* check('with the partition key named, it fails', failed);
        yield* check(
          'it names the version and the key that moved',
          message.includes('Task v1 → v2: unchanged failed: boardId changed'),
        );
      }),
  });
});

describe('a test finds the old row a migration cannot read', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    estimate: Schema.String,
  })
    .evolve('v2', { estimate: Schema.Finite }, (v1) => {
      const hours = Number(v1.estimate);
      if (Number.isNaN(hours)) throw new Error(`not a number: ${v1.estimate}`);
      return { ...v1, estimate: hours };
    })
    .build();

  const Fixed = EntityESchema.make('Task', 'taskId', {
    estimate: Schema.String,
  })
    .evolve('v2', { estimate: Schema.NullOr(Schema.Finite) }, (v1) => {
      const hours = Number(v1.estimate);
      return { ...v1, estimate: Number.isFinite(hours) ? hours : null };
    })
    .build();

  const outcome = (check: Promise<void>) =>
    Effect.promise(() =>
      check.then(
        () => ({ failed: false, message: '' }),
        (error: Error) => ({ failed: true, message: error.message }),
      ),
    );

  promise({
    title:
      'A test finds the old row a migration cannot read, before any user does',
    description:
      '`expectUpgradable` generates rows every version could have stored and reads each at the latest version. It names the version that fails and the smallest row that shows it.',
    prepare: outcome(expectUpgradable(Fixed)).pipe(
      Effect.tap(({ failed }) =>
        check('a migration that handles every row passes', !failed),
      ),
    ),
    act: () => outcome(expectUpgradable(Task)),
    verify: ({ failed, message }) =>
      Effect.gen(function* () {
        yield* check('the forgetful migration is caught', failed);
        yield* check(
          'the report names the version and why it failed',
          message.includes('Task v1 → v2: upgrade failed') &&
            message.includes('not a number'),
        );
        yield* check(
          'the report shows a stored v1 row that breaks it',
          /stored row: \{.*"_v":"v1"\}/.test(message),
        );
      }),
  });
});

describe('an old task gets the new field', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    status: Schema.Literals(['open', 'done']),
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  promise({
    title: 'An old task gets the new field with its default',
    description:
      'A value written at v1 decodes to the v2 shape, with the field v2 added filled by its migration.',
    prepare: Effect.gen(function* () {
      const v1Value = {
        _v: 'v1',
        taskId: 't1',
        boardId: 'work',
        title: 'Plan',
        status: 'open',
      };
      yield* check('the schema is at v2', Task.latestVersion === 'v2');
      yield* check('the old value has no priority', !('priority' in v1Value));
      return { v1Value };
    }),
    act: ({ v1Value }) =>
      Schema.decodeUnknownEffect(Task.schema)(v1Value).pipe(
        Effect.map((decoded) => ({ decoded })),
      ),
    verify: ({ decoded }, { v1Value }) =>
      Effect.gen(function* () {
        yield* check(
          'the decoded task has the default priority',
          decoded.priority === 'low',
        );
        yield* check(
          'every v1 field survives unchanged',
          decoded.taskId === v1Value.taskId &&
            decoded.boardId === v1Value.boardId &&
            decoded.title === v1Value.title &&
            decoded.status === v1Value.status,
        );
      }),
  });
});

describe('saving always uses the latest version', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  promise({
    title: 'Saving an old value back always stores the latest version',
    description:
      'Decoding understands every version; encoding speaks only the latest. No migration runs on the write path.',
    prepare: Effect.gen(function* () {
      const v1Value = {
        _v: 'v1',
        taskId: 't1',
        boardId: 'work',
        title: 'Plan',
      };
      const decoded = yield* Schema.decodeUnknownEffect(Task.schema)(v1Value);
      yield* check(
        'the old value decoded to the latest shape',
        decoded.priority === 'low',
      );
      return { v1Value, decoded };
    }),
    act: ({ decoded }) =>
      Schema.encodeEffect(Task.schema)(decoded).pipe(
        Effect.map((encoded) => ({ encoded })),
      ),
    verify: ({ encoded }) =>
      Effect.gen(function* () {
        yield* check('the written value is stamped v2', encoded._v === 'v2');
        yield* check(
          'the written value carries the v2 field',
          encoded.priority === 'low',
        );
      }),
  });
});
