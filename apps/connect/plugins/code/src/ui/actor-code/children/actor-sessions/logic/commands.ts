import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  CodeDevice,
  CodeReplica,
  codeAt,
  encodeSession,
  failedOf,
  GroupBy,
  plainly,
  Prefs,
  PREFS,
  SessionAt,
} from '../../../logic/shared/index.ts';
import { Tails } from '../../../capabilities/tails/contract/index.ts';

type At = SessionAt;

const Settle = Replica.mutation('SettleSession', {
  uses: [CodeReplica],
  into: ({ key }: At) => [CodeReplica.at(key)],
  optimistic: ({ key, session }: At) => {
    const sessions = CodeReplica.at(key).sessions;
    if (sessions.has(session))
      sessions.update(session, (draft) => {
        draft.settledAt = Date.now();
      });
  },
  run: ({ key, session }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      const saved = yield* code
        .Settle({ session })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeSession(saved)];
    }).pipe(Effect.scoped),
});

const Unsettle = Replica.mutation('UnsettleSession', {
  uses: [CodeReplica],
  into: ({ key }: At) => [CodeReplica.at(key)],
  optimistic: ({ key, session }: At) => {
    const sessions = CodeReplica.at(key).sessions;
    if (sessions.has(session))
      sessions.update(session, (draft) => {
        draft.settledAt = null;
      });
  },
  run: ({ key, session }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      const saved = yield* code
        .Unsettle({ session })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeSession(saved)];
    }).pipe(Effect.scoped),
});

const encodePrefs = Schema.encodeEffect(Prefs.entity);

const SaveGroupBy = Replica.mutation('SaveGroupBy', {
  uses: [CodeDevice],
  into: () => [CodeDevice.at()],
  optimistic: (groupBy: GroupBy) => {
    const prefs = CodeDevice.at().prefs;
    if (prefs.has(PREFS))
      prefs.update(PREFS, (draft) => {
        draft.groupBy = groupBy;
      });
    else prefs.insert({ id: PREFS, groupBy });
  },
  run: (groupBy) =>
    Effect.gen(function* () {
      const _u = yield* nextUlid;
      return [
        yield* encodePrefs({
          value: { id: PREFS, groupBy },
          meta: { _e: 'Prefs', _v: Prefs.latestVersion, _d: false, _u },
        }),
      ];
    }),
});

export const settle = Command.make('settle', {
  args: SessionAt,
  run: (args) =>
    Effect.map(Effect.exit(Settle(args)), (exit) => ({
      _tag: 'Settled' as const,
      args,
      failed: failedOf(exit),
    })),
});

export const unsettle = Command.make('unsettle', {
  args: SessionAt,
  run: (args) =>
    Effect.map(Effect.exit(Unsettle(args)), (exit) => ({
      _tag: 'Unsettled' as const,
      args,
      failed: failedOf(exit),
    })),
});

export const saveGroupBy = Command.make('saveGroupBy', {
  args: Schema.Struct({ groupBy: GroupBy }),
  run: ({ groupBy }) =>
    Effect.map(Effect.exit(SaveGroupBy(groupBy)), (exit) => ({
      _tag: 'Grouped' as const,
      failed: failedOf(exit),
    })),
});

export const fetchAhead = Command.make('fetchAhead', {
  args: Schema.Struct({ rows: Schema.Array(SessionAt) }),
  run: ({ rows }) =>
    Effect.gen(function* () {
      const tails = yield* Tails;
      yield* Effect.forEach(rows, tails.ahead, { discard: true });
    }),
});
