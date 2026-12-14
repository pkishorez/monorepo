import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import { ChangedPathSchema } from '../../../../../../../../../server/rpc/git/contract/index.js';
import {
  CheckSchema,
  ImportSchema,
} from '../../../../../../../../../server/rpc/project/contract/index.js';
import {
  ShownSchema,
  UnchangedSchema,
} from '../../../../../../../../logic/shared/index.js';

const TreePackageSchema = Schema.Struct({
  path: Schema.String,
  name: Schema.String,
  version: Schema.optional(Schema.String),
  check: CheckSchema,
});

const BrokenLinkSchema = Schema.Struct({
  from: Schema.String,
  to: Schema.optional(Schema.String),
  line: Schema.optional(Schema.Number),
  column: Schema.optional(Schema.Number),
  message: Schema.String,
});

const ExceptedLinkSchema = Schema.Struct({
  from: Schema.String,
  to: Schema.String,
  line: Schema.Number,
  column: Schema.Number,
  by: Schema.Literals(['door', 'exception']),
  message: Schema.String,
});

const WarnedSchema = Schema.Struct({
  from: Schema.String,
  line: Schema.Number,
  column: Schema.Number,
  message: Schema.String,
});

const TreePropsSchema = Schema.Struct({
  base: Schema.String,
  name: Schema.String,
  files: Schema.Array(Schema.String),
  packages: Schema.Array(TreePackageSchema),
  links: Schema.Array(ImportSchema),
  dev: Schema.Array(ImportSchema),
  broken: Schema.Array(BrokenLinkSchema),
  warned: Schema.Array(WarnedSchema),
  excepted: Schema.Array(ExceptedLinkSchema),
  doors: Schema.Array(Schema.String),
  shown: ShownSchema,
  outside: Schema.Boolean,
  areas: Schema.NullOr(Schema.Array(Schema.String)),
  changes: Schema.NullOr(Schema.Array(ChangedPathSchema)),
  unchanged: UnchangedSchema,
  ignored: Schema.Boolean,
  leavable: Schema.Boolean,
});

export const TreeShape = Actor.define('Tree', {
  input: Schema.Struct({
    open: Schema.Array(Schema.String),
  }),
  props: TreePropsSchema,
  model: Schema.Struct({
    open: Schema.Array(Schema.String),
    home: Schema.Array(Schema.String),
    selected: Schema.NullOr(Schema.String),
    focus: Schema.NullOr(Schema.String),
  }),
  message: {
    Toggled: { path: Schema.String },
    OpenChosen: { open: Schema.Array(Schema.String) },
    Reset: {},
    Selected: { path: Schema.NullOr(Schema.String) },
    Picked: Schema.Struct({ path: Schema.String }).annotate({
      description:
        'Select one Package the selection depends on or is used by, opening the folders above it so it shows',
    }),
    Revealed: { folders: Schema.Array(Schema.String) },
    Opened: { path: Schema.String },
    Entered: { path: Schema.String },
    Viewed: { path: Schema.String, files: Schema.Array(Schema.String) },
    Left: Schema.Struct({}).annotate({
      description:
        'Leave this Package for the tree of all packages, when it is open inside a monorepo',
    }),
    Focused: Schema.Struct({ path: Schema.NullOr(Schema.String) }).annotate({
      description:
        'Show one folder alone, with the folders outside it that it connects to, or the whole tree again when null',
    }),
  },
  emits: {
    Left: {},
    Opened: { path: Schema.String },
    Entered: { path: Schema.String },
    Viewed: {
      path: Schema.String,
      files: Schema.Array(Schema.String),
      areas: Schema.NullOr(Schema.Array(Schema.String)),
    },
  },
});

export type TreePackage = typeof TreePackageSchema.Type;

export type BrokenLink = typeof BrokenLinkSchema.Type;

export type ExceptedLink = typeof ExceptedLinkSchema.Type;

export type Warned = typeof WarnedSchema.Type;

export interface Findings {
  readonly violations: ReadonlyMap<string, number>;
  readonly cycles: ReadonlyMap<string, number>;
  readonly checks: ReadonlyMap<string, TreePackage['check']>;
}

export type ReachedBy = 'violation' | 'exception' | 'door' | 'module';

export interface Reached {
  readonly folder: string;
  readonly by: ReachedBy;
}

export interface Structure {
  readonly folders: number;
  readonly leaves: ReadonlySet<string>;
  readonly reaches: ReadonlyMap<string, ReadonlyArray<Reached>>;
  readonly doors: ReadonlyMap<string, number>;
}

export interface Finding {
  readonly message: string;
  readonly where: string;
}

export interface SelectionFindings {
  readonly violations: ReadonlyArray<Finding>;
  readonly warnings: ReadonlyArray<Finding>;
  readonly excepted: ReadonlyArray<Finding>;
}

export type TreeProps = typeof TreePropsSchema.Type;
