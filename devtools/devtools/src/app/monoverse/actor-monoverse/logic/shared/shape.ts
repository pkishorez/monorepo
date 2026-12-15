import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';

import { ReadProjects } from '../../../replica/index.js';
import { ProjectEntrySchema } from '../../../server/rpc/projects/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';

export const ModeSchema = Schema.Literals(['files', 'changes', 'explore']);
export type Mode = typeof ModeSchema.Type;

export const WhereSchema = Schema.Struct({
  package: Schema.NullOr(Schema.String),
  branch: Schema.NullOr(Schema.String),
  base: Schema.NullOr(Schema.String),
  mode: ModeSchema,
  file: Schema.NullOr(Schema.String),
  shots: Schema.Boolean,
});
export type Where = typeof WhereSchema.Type;

export const PlaceSchema = Schema.Struct({
  project: Schema.NullOr(Schema.String),
  ...WhereSchema.fields,
});
export type Place = typeof PlaceSchema.Type;

export const MonoverseShape = Actor.define('Monoverse', {
  requires: [Projects, ...Replica.requires(ReadProjects)],
  input: PlaceSchema,
  props: Schema.UndefinedOr(PlaceSchema),
  model: {
    place: PlaceSchema,
    picked: Schema.NullOr(ProjectEntrySchema),
  },
  data: { projects: ReadProjects.data },
  message: {
    ListAsked: {},
    Followed: { place: PlaceSchema },
    Picked: { project: ProjectEntrySchema },
    ProjectLeft: Schema.Struct({}).annotate({
      description: 'Go back to the list of projects',
    }),
    Moved: WhereSchema.fields,
  },
  emits: { Moved: PlaceSchema.fields },
});
