import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const SecretSchema = EntityESchema.make('Secret', 'name', {
  value: Schema.String,
  last4: Schema.String,
  checked: Schema.Literals(['unchecked', 'good', 'bad']),
  setAt: Schema.Finite,
}).build();

const table = StdTable.define('secrets').primary('pk', 'sk').build();

const secrets = table.entity(SecretSchema).primary().build();

export const secretsTable = StdTable.make(table, { secrets });
