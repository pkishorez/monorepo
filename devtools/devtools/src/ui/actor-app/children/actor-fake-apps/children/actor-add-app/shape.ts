import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ProjectSchema,
  WorktreeSchema,
} from '../../../../../../server/rpc/contract/index.js';
import {
  KnownFakeApps,
  Packages,
  Worktrees,
} from '../../../../../replica/index.js';

const KESTACK = {
  id: 'kestack',
  folder: '/Users/ada/code/kestack',
  path: '~/code/kestack',
  name: 'kestack',
  found: true,
  worktrees: 2,
};

const LOST = { ...KESTACK, id: 'lost', found: false };

const CONNECT = {
  name: 'connect-v2',
  folder: '/Users/ada/code/trees/connect-v2',
  path: '~/code/trees/connect-v2',
  branch: 'feat/connect-v2',
  main: false,
};

export const AddAppShape = Actor.define('AddApp', {
  description:
    'Adds a Fake App in three steps: a Project, one of its worktrees, then one of the packages in it',
  requires: [KnownFakeApps, Worktrees, Packages],
  data: {
    known: KnownFakeApps.data,
    worktrees: Worktrees.data,
    packages: Packages.data,
  },
  input: Schema.Struct({ project: Schema.NullOr(ProjectSchema) }),
  props: {
    adding: Schema.NullOr(Schema.String),
    refused: Schema.NullOr(Schema.String),
  },
  model: {
    only: Schema.Boolean,
    filter: Schema.String,
    active: Schema.NullOr(Schema.String),
  },
  state: {
    Projects: {},
    Worktrees: { project: ProjectSchema },
    Packages: { project: ProjectSchema, worktree: WorktreeSchema },
  },
  message: {
    ProjectChosen: Schema.Struct({
      project: ProjectSchema.annotate({ examples: [KESTACK, LOST] }),
    }).annotate({
      title: 'Choose a project',
      description:
        'Lists the worktrees of a Project; one whose folder is gone is left as it is',
    }),
    WorktreeChosen: Schema.Struct({
      worktree: WorktreeSchema.annotate({ examples: [CONNECT] }),
    }).annotate({
      title: 'Choose a worktree',
      description: 'Lists the packages of a worktree of the Project chosen',
    }),
    WentBack: Schema.Struct({
      to: Schema.Literals(['Projects', 'Worktrees']),
    }).annotate({
      title: 'Go back',
      description:
        'Goes back to the Projects or to the worktrees of the Project chosen',
    }),
    FilterChanged: Schema.Struct({
      filter: Schema.String.annotate({ examples: ['hyb', ''] }),
    }).annotate({
      title: 'Filter',
      description:
        'Shows only the Projects, worktrees or packages of this step whose name, branch or path holds this text, in any case',
    }),
    EntryPointed: Schema.Struct({
      key: Schema.String.annotate({
        examples: ['kestack', '/Users/ada/code/kestack/apps/hybrid'],
      }),
    }).annotate({
      title: 'Highlight an entry',
      description:
        'Marks a Project by its id, or a worktree or Fake App by its folder, as the one Enter chooses, as the arrow keys and the pointer do',
    }),
    PackageChosen: Schema.Struct({
      folder: Schema.String.annotate({
        examples: ['/Users/ada/code/kestack/apps/hybrid'],
      }),
    }).annotate({
      title: 'Add a Fake App',
      description:
        'Adds the Fake App of a package, by its folder, and opens its page, which builds it; opens the page of one already added',
    }),
  },
  emits: { Picked: { folder: Schema.String } },
});
