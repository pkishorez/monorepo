import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Disk } from '../../../services/disk/contract/index.js';
import { Begun, KeepingRecord } from '../../../shared/index.js';

export const Entry = Schema.Struct({ key: Schema.String, begun: Begun });
export type Entry = typeof Entry.Type;

const Found = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  size: Schema.Finite,
});

export const KeeperShape = Actor.define('Keeper', {
  description:
    'The files this device keeps from one Computer: it reads what is on the device, tidies the phone’s downloads, then keeps each file as its own Copy',
  requires: [Disk],
  model: {
    online: Schema.Boolean,
    files: Schema.Array(Entry),
    clearing: Schema.Array(Schema.String),
  },
  state: { Scanning: {}, Sweeping: {}, Ready: {} },
  message: {
    Scanned: {
      found: Schema.Array(Found),
      left: Schema.Array(
        Schema.Struct({ record: KeepingRecord, ready: Schema.Boolean }),
      ),
    },
    Swept: {},
    Reached: { online: Schema.Boolean },
    KeepAsked: { key: Schema.String },
    DropAsked: { key: Schema.String },
    Cleared: { key: Schema.String },
  },
});
