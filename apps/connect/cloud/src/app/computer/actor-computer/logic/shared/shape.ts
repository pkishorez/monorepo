import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import {
  NOTHING_SAVED,
  Runner,
  Saved,
  SavedReplica,
} from '../../../../logic/shared/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const Adding = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  checked: Schema.Boolean,
  pending: Schema.Boolean,
  failed: Schema.NullOr(Schema.String),
});
export type Adding = typeof Adding.Type;

export const Dialog = Schema.Literals(['rename', 'remove']);

export const ComputerShape = Actor.define('Computer', {
  description:
    'One Computer: its Plugins and their Instances, adding an Instance, and renaming or removing the Computer.',
  requires: [Account, SavedReplica, Cloud, Reach, Navigation],
  input: Schema.Struct({ id: Schema.String }),
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  model: {
    id: Schema.String,
    adding: Schema.NullOr(Adding),
    dialog: Schema.NullOr(Dialog),
    draft: Schema.String,
    pending: Schema.Boolean,
    failed: Schema.NullOr(Schema.String),
  },
  message: {
    AddOpened: asked(
      { plugin: Schema.NullOr(Schema.String) },
      'Open the Add instance sheet with this Plugin picked, or the first Plugin',
    ),
    AddClosed: asked({}, 'Close the Add instance sheet without adding'),
    PluginPicked: asked(
      { plugin: Schema.String },
      'Pick the Plugin the new Instance runs',
    ),
    NameTyped: asked(
      { name: Schema.String },
      'Type the new Instance’s name: lowercase letters, digits and dashes',
    ),
    NameLeft: asked(
      {},
      'Leave the name field: from now on the name is checked as it is typed',
    ),
    RunnerPicked: asked(
      { runner: Runner },
      'Pick how the new Instance runs: process or docker',
    ),
    AddSubmitted: asked(
      {},
      'Add the Instance the sheet describes, through Connect Cloud',
    ),
    Added: {},
    AddFailed: { reason: Schema.String },
    DialogOpened: asked(
      { dialog: Dialog },
      'Open the dialog to rename this Computer, or to remove it',
    ),
    DialogClosed: asked({}, 'Close the rename or remove dialog'),
    DraftTyped: asked(
      { name: Schema.String },
      'Type the name this Computer shows as; blank shows the name it reports',
    ),
    Renamed: asked({}, 'Rename this Computer to the name typed'),
    Removed: asked(
      {},
      'Remove this Computer from the account for good: its ke-connect can no longer report',
    ),
    Settled: { removed: Schema.Boolean },
    ActionFailed: { reason: Schema.String },
    InstancePicked: asked(
      { plugin: Schema.String, instance: Schema.String },
      'Show this Instance’s Status Page in place of the one open beside the Computer',
    ),
    Upped: asked({}, 'Go up to Home when no screen is below this Computer'),
    Retried: asked({}, 'Ask Connect Cloud for the Computers again now'),
  },
});

export type NameProblem =
  | { readonly _tag: 'Empty' }
  | { readonly _tag: 'Shape'; readonly suggestion: string }
  | { readonly _tag: 'Taken' };

export type Docker = 'running' | 'missing' | 'unknown';
