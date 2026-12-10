import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Pages } from '../../../../../../../../../services/pages/contract/index.ts';
import { Storage } from '../../../../../../../../../services/storage/contract/index.ts';
import {
  Computer,
  Person,
  Plugin,
} from '../../../../../../logic/shared/index.ts';

const KeptDatabase = Schema.Struct({
  name: Schema.Literals(['device', 'doors', 'listing']),
  account: Schema.NullOr(Schema.String),
  bytes: Schema.Finite,
});

export const Kept = Schema.Struct({
  estimate: Schema.NullOr(Schema.Finite),
  persistence: Schema.Literals(['kept', 'evictable', 'refused', 'unknown']),
  databases: Schema.Array(KeptDatabase),
});
export type Kept = typeof Kept.Type;

export const Door = Schema.Struct({
  plugin: Schema.String,
  url: Schema.NullOr(Schema.String),
});
export type Door = typeof Door.Type;

export const ThisDeviceShape = Actor.define('ThisDevice', {
  description:
    'What Connect keeps on this browser: the space it takes, whether the browser keeps it, a way into each app’s own About to see and clear what that app keeps, and clearing what Connect itself keeps',
  requires: [Storage, Pages],
  props: {
    active: Person,
    others: Schema.Array(Person),
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    persisting: Schema.Boolean,
    clearing: Schema.Boolean,
    failed: Schema.NullOr(Schema.String),
  },
  data: {
    kept: { schema: Kept },
    doors: { schema: Schema.Array(Door), initial: [] },
  },
  message: {
    PersistChosen: Schema.Struct({}).annotate({
      description:
        'Ask the browser to keep Connect’s data here until it is cleared, instead of clearing it when space runs low',
    }),
    PersistEnded: {},
    ClearChosen: Schema.Struct({}).annotate({
      description:
        'Delete what Connect keeps for offline here, every account’s Computers and apps, then reload; sent only once the person confirmed',
    }),
    Cleared: {},
    ClearFailed: { why: Schema.String },
  },
});
