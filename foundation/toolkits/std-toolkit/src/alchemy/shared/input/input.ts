import { Effect } from 'effect';
import {
  loadSteps,
  splitVersionedName,
  type Migrations,
} from '../../../db/index.js';
import { TableSnapshot, type TableSource } from '../../../snapshot/index.js';

export interface SerializedVersion {
  readonly version: number;
  readonly snapshot: unknown;
  readonly localIndexOrder: readonly string[];
}

export const versionsOf = (
  migrations: Migrations,
): Effect.Effect<readonly SerializedVersion[]> =>
  Effect.gen(function* () {
    const { table } = migrations;
    const { version } = splitVersionedName(table.meta.logicalName);
    const steps = yield* loadSteps(migrations);
    return yield* Effect.forEach(
      [...steps.map(({ from }) => from), table],
      (each, at) =>
        TableSnapshot.serialize(
          TableSnapshot.capture(each as unknown as TableSource),
        ).pipe(
          Effect.map((snapshot) => ({
            version: version - steps.length + at,
            snapshot,
            localIndexOrder: Object.keys(each.meta.localSecondaryIndexes),
          })),
        ),
    );
  }).pipe(Effect.orDie);
