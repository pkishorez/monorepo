import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Disk } from '../../../../../services/disk/contract/index.js';
import {
  Begun,
  KeepFailed,
  KeepingRecord,
} from '../../../../../shared/index.js';

const Asked = Schema.Struct({ title: Schema.String, path: Schema.String });

export const CopyShape = Actor.define('Copy', {
  description:
    'One file kept on this device from a Computer: asked for, waiting for the Computer, coming in, kept, or failed',
  requires: [Disk],
  input: { key: Schema.String, begun: Begun },
  props: { online: Schema.Boolean },
  model: { key: Schema.String, asks: Schema.Finite },
  state: {
    Idle: {},
    Preparing: Asked.fields,
    Refused: { why: Schema.String },
    Waiting: { record: KeepingRecord },
    Keeping: { record: KeepingRecord, progress: Schema.NullOr(Schema.Finite) },
    Kept: { title: Schema.String, size: Schema.Finite },
    Failed: { title: Schema.String, why: Schema.String },
  },
  message: {
    KeepAsked: Asked.fields,
    Prepared: { record: KeepingRecord },
    PrepareFailed: { why: Schema.String },
    Reached: {},
    Progressed: { progress: Schema.NullOr(Schema.Finite) },
    Landed: { title: Schema.String, size: Schema.Finite },
    Vanished: {},
    TransferFailed: { why: Schema.String },
  },
  operations: {
    keep: { args: Asked.fields, result: Schema.Void, error: KeepFailed },
  },
});
