import { Effect, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Platform } from '@kestack/web-platform/plugins';
import { runtime } from './shared/records/index.ts';

export const Overview = Actor.define('Overview', {
  model: {
    platform: Schema.NullOr(Platform),
  },
  message: {
    Read: { platform: Platform },
  },
});

export const OverviewLive = Overview.build({
  init: () => ({ model: { platform: null } }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(runtime, (read) =>
          self.send({ _tag: 'Read', platform: read }),
        ),
    },
  },
  on: {
    Read: ({ platform }) => ({ model: { platform } }),
  },
});
