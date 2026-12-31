import { Effect, Schema } from 'effect';
import { EntityESchema } from '../../../eschema/index.js';
import { StdTable } from '../../std-table/index.js';
import { Migrations } from '../index.js';
import { toV2, toV3, V1, V2, V3 } from './tables.js';

const loadV2 = async () => ({ default: toV2 });
const loadV3 = async () => ({ default: toV3 });

Migrations.make(V1);
Migrations.make(V2, {});
Migrations.make(V3, { v2: loadV3 });
Migrations.make(V3, { v1: loadV2, v2: loadV3 });

// @ts-expect-error v1 has no older version
Migrations.make(V1, {});
// @ts-expect-error a later version says which older ones it supports
Migrations.make(V2);
// @ts-expect-error v1 cannot reach v3 without the step from v2
Migrations.make(V3, { v1: loadV2 });
// @ts-expect-error the step under v2 must start from v2
Migrations.make(V3, { v2: loadV2 });

const rest = { notes: 'keep', logs: 'drop', settings: 'keep' } as const;

Migrations.step(V1, V2, { users: () => ({}), ...rest });
Migrations.step(V1, V2, {
  users: ({ value }) =>
    Effect.map(V1.entities.users.get({ userId: value.userId }), () => ({
      departments: [{ departmentId: 'a', name: value.name }],
    })),
  ...rest,
});

// @ts-expect-error every entity of the old version is listed
Migrations.step(V1, V2, rest);
// @ts-expect-error a value that changed cannot be kept
Migrations.step(V1, V2, { users: 'keep', ...rest });
// @ts-expect-error logs is not in the new version
Migrations.step(V1, V2, { users: 'drop', ...rest, logs: 'keep' });
Migrations.step(V1, V2, {
  // @ts-expect-error a row fits the new version's shape
  users: ({ value }) => ({ users: { userId: value.userId } }),
  ...rest,
});
// @ts-expect-error a step goes one version up
Migrations.step(V1, V3, { users: 'drop', ...rest });
Migrations.step(V1, V2, {
  // @ts-expect-error a mapping reads the old version, never the new one
  users: () =>
    Effect.map(V2.entities.departments.get({ departmentId: 'a' }), () => ({})),
  ...rest,
});

const other = StdTable.define('other', 'v2').primary('pk', 'sk').build();
const Other = StdTable.make(other, {
  things: other
    .entity(EntityESchema.make('Thing', 'id', { name: Schema.String }).build())
    .primary()
    .build(),
});
// @ts-expect-error both versions are of one table
Migrations.step(V1, Other, { users: 'drop', ...rest, notes: 'drop' });
