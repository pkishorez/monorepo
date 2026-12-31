import { Schema } from 'effect';
import { EntityESchema, ESchema } from '../../../eschema/index.js';
import { StdTable } from '../../std-table/index.js';
import { Migrations } from '../index.js';

const define = <const V extends `v${number}`>(version: V) =>
  StdTable.define('app', version)
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();

const one = StdTable.define('app')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const Note = EntityESchema.make('Note', 'noteId', {
  body: Schema.String,
}).build();
const Log = EntityESchema.make('Log', 'logId', { line: Schema.String }).build();
const Settings = ESchema.make('Settings', { theme: Schema.String }).build();

export const V1 = StdTable.make(one, {
  users: one
    .entity(
      EntityESchema.make('User', 'userId', {
        name: Schema.String,
        department: Schema.String,
      }).build(),
    )
    .primary()
    .index('GSI1', 'byDepartment', { pk: ['department'], sk: ['userId'] })
    .build(),
  notes: one.entity(Note).primary().build(),
  logs: one.entity(Log).primary().build(),
  settings: one.singleEntity(Settings).default({ theme: 'light' }),
});

const two = define('v2');

export const V2 = StdTable.make(two, {
  users: two
    .entity(
      EntityESchema.make('User', 'userId', {
        fullName: Schema.String,
        departmentId: Schema.String,
      }).build(),
    )
    .primary()
    .index('GSI1', 'byDepartment', { pk: ['departmentId'], sk: ['userId'] })
    .build(),
  departments: two
    .entity(
      EntityESchema.make('Department', 'departmentId', {
        name: Schema.String,
      }).build(),
    )
    .primary()
    .build(),
  notes: two.entity(Note).primary().build(),
  settings: two.singleEntity(Settings).default({ theme: 'light' }),
});

const three = define('v3');

export const V3 = StdTable.make(three, {
  people: three
    .entity(
      EntityESchema.make('Person', 'personId', {
        fullName: Schema.String,
      }).build(),
    )
    .primary()
    .build(),
  notes: three.entity(Note).primary().build(),
  settings: three.singleEntity(Settings).default({ theme: 'light' }),
});

export const toV2 = Migrations.step(V1, V2, {
  users: ({ value }) => ({
    users: {
      userId: value.userId,
      fullName: value.name,
      departmentId: value.department.toLowerCase(),
    },
    departments: {
      departmentId: value.department.toLowerCase(),
      name: value.department.toUpperCase(),
    },
  }),
  notes: 'keep',
  logs: 'drop',
  settings: 'keep',
});

export const toV3 = Migrations.step(V2, V3, {
  users: ({ value }) => ({
    people: { personId: value.userId, fullName: value.fullName },
  }),
  departments: 'drop',
  notes: 'keep',
  settings: 'keep',
});

export const first = Migrations.make(V1);
export const second = Migrations.make(V2, {
  v1: async () => ({ default: toV2 }),
});
export const third = Migrations.make(V3, {
  v1: async () => ({ default: toV2 }),
  v2: async () => ({ default: toV3 }),
});
