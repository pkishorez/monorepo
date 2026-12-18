import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { WorktreeSchema } from '../../../../../server/contracts/projects/index.js';
import { Projects } from '../../../../services/projects/contract/index.js';

const State = Schema.TaggedUnion({
  Viewing: { refusal: Schema.NullOr(Schema.String) },
  Adding: { branch: Schema.String },
  Removing: { path: Schema.String },
  Unreadable: { message: Schema.String },
});

export type Worktree = typeof WorktreeSchema.Type;

export const WorktreeShape = Actor.define('Worktree', {
  requires: [Projects],
  input: Schema.Struct({ path: Schema.String }),
  props: Schema.UndefinedOr(Schema.Struct({ path: Schema.String })),
  model: Schema.Struct({
    path: Schema.String,
    round: Schema.Number,
    worktrees: Schema.NullOr(Schema.Array(WorktreeSchema)),
    branches: Schema.NullOr(Schema.Array(Schema.String)),
  }),
  state: State,
  message: {
    Followed: { path: Schema.String },
    Listed: { worktrees: Schema.Array(WorktreeSchema) },
    Unread: { message: Schema.String },
    Switched: Schema.Struct({ path: Schema.String }).annotate({
      description: 'Opens another worktree of this project, by its folder',
    }),
    BranchesAsked: Schema.Struct({}).annotate({
      description:
        'Lists the branches no worktree has checked out, to open one in a new worktree',
    }),
    BranchesListed: { branches: Schema.Array(Schema.String) },
    AddAsked: Schema.Struct({ branch: Schema.String }).annotate({
      description:
        'Checks a branch out in a new worktree, in the project’s .claude/worktrees, and opens it',
    }),
    Added: { path: Schema.String },
    RemoveAsked: Schema.Struct({}).annotate({
      description:
        'Removes this worktree, when DevTools made it and nothing in it is uncommitted, and opens the main one',
    }),
    Removed: { main: Schema.String },
    Refused: { message: Schema.String },
  },
  emits: { Picked: { path: Schema.String } },
});
