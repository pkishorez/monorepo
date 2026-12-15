import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';

import { ReadFile } from '../../../../../../../replica/index.js';
import { Projects } from '../../../../../../../services/projects/contract/index.js';

const By = Schema.Struct({ by: Schema.Literals([-1, 1]) });

export const FileShape = Actor.define('File', {
  requires: [Projects, ...Replica.requires(ReadFile)],
  input: Schema.Struct({ root: Schema.String }),
  props: Schema.Struct({
    branch: Schema.NullOr(Schema.String),
    path: Schema.String,
    changes: Schema.Boolean,
    looking: Schema.Boolean,
    since: Schema.NullOr(
      Schema.Struct({ base: Schema.String, deleted: Schema.Boolean }),
    ),
    position: Schema.NullOr(
      Schema.Struct({ at: Schema.Number, of: Schema.Number }),
    ),
    problems: Schema.Array(Schema.String),
  }),
  model: Schema.Struct({ root: Schema.String, whole: Schema.Boolean }),
  data: { file: ReadFile.data },
  message: {
    Retried: Schema.Struct({}).annotate({
      description: 'Read the file again after it could not be read',
    }),
    WholeChosen: Schema.Struct({ whole: Schema.Boolean }).annotate({
      description:
        'With a changed file open, see the whole file or only what changed in it',
    }),
    Stepped: By.annotate({
      description: 'Go to the next changed file, or the previous one',
    }),
    Left: Schema.Struct({}).annotate({
      description: 'On a phone, back to the tree',
    }),
  },
  emits: { Left: {}, Stepped: By.fields },
});
