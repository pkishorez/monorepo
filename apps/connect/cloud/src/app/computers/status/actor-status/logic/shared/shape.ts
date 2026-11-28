import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../../capabilities/account/contract/index.ts';
import {
  AccountData,
  PluginStatus,
} from '../../../../../logic/shared/index.ts';
import { Reach } from '../../../../../../services/reach/contract/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const StatusShape = Actor.define('Status', {
  description:
    'One Plugin on one Computer, drawn the same way for every Plugin: whether it runs, its log, restart, and turning it on or off.',
  requires: [Account, Reach],
  input: Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
  model: {
    computer: Schema.String,
    plugin: Schema.String,
    account: Schema.NullOr(AccountData),
    heard: Schema.Boolean,
    live: Schema.NullOr(PluginStatus),
    log: Schema.Array(Schema.String),
    busy: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    AccountRead: { account: Schema.NullOr(AccountData) },
    Heard: { status: Schema.NullOr(PluginStatus) },
    LogRead: { lines: Schema.Array(Schema.String) },
    Restarted: asked({}, 'Start this Plugin again on its Computer'),
    Toggled: asked(
      { enabled: Schema.Boolean },
      'Turn this Plugin on or off for its Computer, keeping its data',
    ),
    Asked: {},
    Settled: {},
    Failed: { reason: Schema.String },
  },
});
