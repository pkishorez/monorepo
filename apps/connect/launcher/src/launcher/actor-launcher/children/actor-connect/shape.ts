import { Duration, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectProcess } from '../../../services/connect-process/contract/index.ts';
import { Status } from '../../shape.ts';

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

export const LONGEST_WAIT = Duration.toMillis('1 hour');
