import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { ESchema } from '@kestack/std-toolkit/eschema';

const table = StdTable.define('doors').primary('pk', 'sk').build();

const Plan = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('Accounts'),
    keep: Schema.Array(Schema.String),
  }),
  Schema.Struct({
    _tag: Schema.Literal('Computers'),
    account: Schema.String,
    keep: Schema.Array(Schema.String),
  }),
]);

export const KnownDoors = ESchema.make('KnownDoors', {
  doors: Schema.Array(
    Schema.Struct({
      plugin: Schema.String,
      accounts: Schema.Array(Schema.String),
      owed: Schema.Array(Plan),
      sent: Schema.Array(Plan),
    }),
  ),
}).build();

export const doorsTable = StdTable.make(table, {
  knownDoors: table.singleEntity(KnownDoors).default({ doors: [] }),
});
