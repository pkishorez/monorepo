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
).build();

const table = StdTable.define('project-registry')
  .primary('pk', 'sk')
  .gsi('tool', 'toolPk', 'toolSk')
  .build();

const entries = table
  .entity(ProjectEntryEntitySchema)
  .primary()
  .index('tool', 'byTool', { pk: ['tool'] })
  .build();

export const projectTable = StdTable.make(table, { entries });

export const tableName = 'project_registry_data';
