import { Schema } from 'effect';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { ConnectProcess } from '../../../../../services/connect-process/contract/index.ts';
import { Status } from '../../../../logic/shared/index.ts';

const Input = {
  version: Schema.String,
  file: Schema.String,
  cloud: Schema.String,
  launcher: Schema.String,
  environment: Schema.String,
  restartAfter: Schema.Finite,
};

export const ConnectShape = Actor.define('Connect', {
  description: 'One version of Connect, started and kept running',
  requires: [ConnectProcess, DeviceSignIn],
  input: Input,
  model: Input,
  state: {
    Starting: { tries: Schema.Finite },
    Running: { tries: Schema.Finite, since: Schema.Finite },
    Failed: { tries: Schema.Finite, why: Schema.String },
  },
  message: {
    ReadyReported: Schema.Struct({}).annotate({
      title: 'Connect is ready',
      description: 'What Connect says once it has started.',
    }),
    Ended: { why: Schema.String },
    RestartDue: {},
  },
  emits: { Changed: { status: Status } },
  operations: { reportReady: { result: Schema.Void } },
});

export type ConnectState = InstanceOf<typeof ConnectShape>['state'];
