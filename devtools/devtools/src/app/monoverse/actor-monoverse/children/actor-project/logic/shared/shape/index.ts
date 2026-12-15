import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';

import {
  ReadAnalysis,
  ReadBranches,
  ReadChanges,
  ReadPackage,
} from '../../../../../../replica/index.js';
import { Projects } from '../../../../../../services/projects/contract/index.js';
import { WhereSchema } from '../../../../../logic/shared/index.js';

const PickingSchema = Schema.Struct({
  of: Schema.Literals(['branch', 'base']),
  query: Schema.String,
});

const SideSchema = Schema.Literals(['tree', 'contents']);

const OverSchema = Schema.Literals(['Search', 'Problems']);

const TowardsSchema = Schema.Literals(['uses', 'usedBy']);

const Model = Schema.Struct({
  root: Schema.String,
  folder: Schema.NullOr(Schema.String),
  focus: Schema.NullOr(Schema.String),
  folds: Schema.Record(Schema.String, Schema.Array(Schema.String)),
  side: Schema.Literals([...SideSchema.literals, 'opened']),
  widened: Schema.NullOr(TowardsSchema),
  over: Schema.NullOr(OverSchema),
  query: Schema.String,
  picking: Schema.NullOr(PickingSchema),
});

const Path = { path: Schema.String };

export const ProjectShape = Actor.define('Project', {
  requires: [
    Projects,
    ...Replica.requires(ReadAnalysis, ReadPackage, ReadBranches, ReadChanges),
  ],
  input: Schema.Struct({
    root: Schema.String,
    file: Schema.NullOr(Schema.String),
    shots: Schema.Boolean,
  }),
  props: Schema.Struct({
    name: Schema.NullOr(Schema.String),
    ...WhereSchema.fields,
  }),
  model: Model,
  data: {
    analysis: ReadAnalysis.data,
    contents: ReadPackage.data,
    branches: ReadBranches.data,
    changes: ReadChanges.data,
  },
  message: {
    RowTapped: Schema.Struct(Path).annotate({
      description:
        'Tap a row of the tree: a file opens its contents, a folder or Package is selected and, if it was folded, opened',
    }),
    Selected: Schema.Struct(Path).annotate({
      description:
        'Select a row and nothing else; what is beside the tree follows it',
    }),
    FolderToggled: Schema.Struct(Path).annotate({
      description: 'Fold or unfold one folder, selecting nothing',
    }),
    EverythingToggled: Schema.Struct(Path).annotate({
      description:
        'Fold a folder and every folder in it or, when it is folded, open them all; the empty path is the whole tree',
    }),
    ShownAlone: Schema.Struct(Path).annotate({
      description: 'Show only one folder or Package in the tree',
    }),
    CrumbChosen: Schema.Struct(Path).annotate({
      description:
        'Go out to a folder above what the tree shows; the empty path is the whole project',
    }),
    Picked: Schema.Struct(Path).annotate({
      description:
        'Go to a path from the search, the problems or the picture, opening the folders above it',
    }),
    ConnectionsAsked: Schema.Struct(Path).annotate({
      description: 'Select a path and see what it connects to',
    }),
    ModeChosen: Schema.Struct({ mode: WhereSchema.fields.mode }).annotate({
      description:
        'See every file, only what changed, or what uses what is selected and what it uses',
    }),
    SideChosen: Schema.Struct({ side: SideSchema }).annotate({
      description:
        'On a phone, show the tree or the contents of what is selected',
    }),
    Widened: Schema.Struct({
      towards: Schema.NullOr(TowardsSchema),
    }).annotate({
      description:
        'Show every neighbour the selection uses, or is used by; null shows the few with the most connections',
    }),
    OverChosen: Schema.Struct({ over: Schema.NullOr(OverSchema) }).annotate({
      description:
        'Open the search or the list of problems over the tree; null closes it',
    }),
    Searched: Schema.Struct({ query: Schema.String }).annotate({
      description: 'Look for a file, folder or Package by its name or path',
    }),
    Retried: Schema.Struct({}).annotate({
      description: 'Read the project, its branches and its changes again',
    }),
    PickingChosen: Schema.Struct({
      of: Schema.NullOr(PickingSchema.fields.of),
    }).annotate({
      description:
        'Open the list of branches to show or to compare with; null closes it',
    }),
    BranchSearched: Schema.Struct({ query: Schema.String }).annotate({
      description: 'Look for a branch by its name',
    }),
    BranchChosen: Schema.Struct({ branch: Schema.String }).annotate({
      description: 'Show another branch or worktree of the project',
    }),
    BaseChosen: Schema.Struct({ base: Schema.String }).annotate({
      description:
        'Compare with another branch, or with the last commit for uncommitted work only',
    }),
    Stepped: Schema.Struct({ by: Schema.Literals([-1, 1]) }).annotate({
      description: 'With a changed file open, go to the next or previous one',
    }),
    ShotsAsked: Schema.Struct({}).annotate({
      description: "Open the pictures of the Package's Stories",
    }),
    ShotsLeft: {},
    Left: Schema.Struct({}).annotate({
      description:
        'One step out: from a folder or Package shown alone to what holds it, then out of the project',
    }),
  },
  emits: {
    Moved: WhereSchema.fields,
    Left: {},
  },
});

export type Model = typeof Model.Type;
export type Picking = typeof PickingSchema.Type;
export type Side = typeof SideSchema.Type;
export type Over = typeof OverSchema.Type;
export type Towards = typeof TowardsSchema.Type;
