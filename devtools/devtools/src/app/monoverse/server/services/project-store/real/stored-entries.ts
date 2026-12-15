import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { StdTable } from '@kestack/std-toolkit/db';

export const ProjectEntryEntitySchema = EntityESchema.make(
  'ProjectEntry',
  'id',
  {
    tool: Schema.Literals(['monoverse', 'laymos']),
    path: Schema.String,
    label: Schema.NullOr(Schema.String),
    addedAt: Schema.Finite,
  },
)
  .evolve('v2', { tool: null, label: null }, ({ id, path, addedAt }) => ({
    id,
    path,
    addedAt,
  }))
  .build();

const table = StdTable.define('project-registry').primary('pk', 'sk').build();

const entries = table.entity(ProjectEntryEntitySchema).primary().build();

export const projectTable = StdTable.make(table, { entries });

export const tableName = 'project_registry_data';
