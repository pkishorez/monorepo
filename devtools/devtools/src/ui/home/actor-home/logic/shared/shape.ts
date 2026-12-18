import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ProjectSchema } from '../../../../../server/contracts/projects/index.js';
import { Projects } from '../../../../services/projects/contract/index.js';

const State = Schema.TaggedUnion({
  Choosing: { refusal: Schema.NullOr(Schema.String) },
  Opening: { path: Schema.String },
});

export const HomeShape = Actor.define('Home', {
  requires: [Projects],
  model: Schema.Struct({
    recent: Schema.NullOr(Schema.Array(ProjectSchema)),
  }),
  state: State,
  message: {
    Listed: { recent: Schema.Array(ProjectSchema) },
    OpenAsked: Schema.Struct({ path: Schema.String }).annotate({
      description:
        'Opens the git repository at path, an absolute folder, at its main worktree',
    }),
    Opened: { path: Schema.String },
    Refused: { message: Schema.String },
  },
  emits: { Opened: { path: Schema.String } },
});
