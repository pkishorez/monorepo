import { Effect, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { RuntimeRecord, runtime } from './shared/records/index.ts';

export const Overview = Actor.define('Overview', {
  model: {
    runtime: Schema.NullOr(RuntimeRecord),
  },
  message: {
    Read: { runtime: RuntimeRecord },
  },
});

export const OverviewLive = Overview.build({
  init: () => ({ model: { runtime: null } }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(runtime, (read) =>
          self.send({ _tag: 'Read', runtime: read }),
        ),
    },
  },
  on: {
    Read: ({ runtime }) => ({ model: { runtime } }),
  },
});
