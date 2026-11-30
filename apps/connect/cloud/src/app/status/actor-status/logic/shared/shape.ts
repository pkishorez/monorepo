import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import {
  NOTHING_SAVED,
  PluginStatus,
  Saved,
  SavedLogs,
  SavedReplica,
} from '../../../../logic/shared/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const Action = Schema.Literals(['Restart', 'Stop', 'Start', 'Delete']);
export type Action = typeof Action.Type;

export const StatusShape = Actor.define('Status', {
  description:
    'One Instance on one Computer, drawn the same way for every Plugin: its Status, why it failed, its log, and restart, stop, start and delete.',
  requires: [Account, SavedReplica, Cloud, Reach, Navigation],
  input: Schema.Struct({
    computer: Schema.String,
    plugin: Schema.String,
    instance: Schema.String,
  }),
  data: {
    saved: { schema: Saved, initial: NOTHING_SAVED },
    log: SavedLogs.result,
  },
  model: {
    account: Schema.NullOr(Schema.String),
    computer: Schema.String,
    plugin: Schema.String,
    instance: Schema.String,
    live: Schema.NullOr(PluginStatus),
    lines: Schema.NullOr(Schema.Array(Schema.String)),
    asking: Schema.NullOr(Action),
    failed: Schema.NullOr(
      Schema.Struct({ action: Action, reason: Schema.String }),
    ),
    deleting: Schema.Boolean,
    deleted: Schema.Boolean,
  },
  message: {
    AccountKnown: { account: Schema.NullOr(Schema.String) },
    Heard: { status: Schema.NullOr(PluginStatus) },
    LogRead: { lines: Schema.Array(Schema.String) },
    Asked: asked(
      { action: Action },
      'Restart, stop, start or delete this Instance. Deleting stops it and keeps its data on the Computer',
    ),
    DeleteOpened: asked({}, 'Ask whether to delete this Instance'),
    DeleteClosed: asked({}, 'Keep this Instance: close the delete question'),
    Settled: { action: Action },
    Failed: { action: Action, reason: Schema.String },
    FailureSeen: asked({}, 'Dismiss what went wrong with the last action'),
    Upped: asked(
      {},
      'Go up to this Instance’s Computer when no screen is below its Status Page',
    ),
    Retried: asked({}, 'Ask Connect Cloud for the Computers again now'),
  },
});
