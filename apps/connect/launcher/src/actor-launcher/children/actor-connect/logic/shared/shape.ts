import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { ConnectProcess } from '../../../../../services/connect-process/contract/index.ts';
import { Status } from '../../../../logic/shared/index.ts';

const Input = {
  version: Schema.String,
  file: Schema.String,
  launcher: Schema.String,
  key: Schema.String,
  restartAfter: Schema.Finite,
};

export const ConnectShape = Actor.define('Connect', {
  description: 'One version of Connect, started and kept running',
  requires: [ConnectProcess],
  input: Input,
  model: Input,
  state: {
    Starting: { tries: Schema.Finite },
    Running: { tries: Schema.Finite, since: Schema.Finite },
    Failed: { tries: Schema.Finite, why: Schema.String },
  },
  message: {
    Started: {},
    Ended: { why: Schema.String },
    RestartDue: {},
  },
  emits: { Changed: { status: Status } },
});

export type ConnectState = InstanceOf<typeof ConnectShape>['state'];
