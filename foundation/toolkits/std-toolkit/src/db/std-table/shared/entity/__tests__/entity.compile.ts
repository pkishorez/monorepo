import { Schema } from 'effect';
import { EntityESchema } from '../../../../../eschema/entity-eschema/index.js';
import { ESchema } from '../../../../../eschema/eschema/index.js';
import { StdTable } from '../../../table/index.js';
import type { CheckOp } from '../entity.js';
import type { TableEffect } from '../index.js';

const table = StdTable.define('entity-compile').primary('pk', 'sk').build();

const recordDefinition = table
  .entity(
    EntityESchema.make('Record', 'recordId', {
      category: Schema.String,
      value: Schema.Finite,
    }).build(),
  )
  .primary({ pk: ['category'] })
  .build();

const settingsDefinition = table
  .singleEntity(ESchema.make('Settings', { enabled: Schema.Boolean }).build())
  .default({ enabled: true });

const {
  entities: { records: record, settings },
} = StdTable.make(table, {
  records: recordDefinition,
  settings: settingsDefinition,
});

const check = record.tx.check(
  { recordId: 'record-1', category: 'documents' },
  (current) => current.value > 0,
);
const exactCheck: TableEffect<
  CheckOp<'entity-compile'>,
  'entity-compile'
> = check;

record.tx.check(
  { recordId: 'record-1', category: 'documents' },
  // @ts-expect-error A get-and-check function must return a boolean.
  () => 1,
);

// @ts-expect-error Single entities do not support get-and-check.
settings.tx.check({}, () => true);

void exactCheck;
