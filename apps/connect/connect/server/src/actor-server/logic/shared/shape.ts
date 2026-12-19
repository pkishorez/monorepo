import { Schema } from 'effect';
import { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Launcher } from '../../../services/launcher/contract/index.ts';

export const ServerShape = Actor.define('Server', {
  description: 'Connect on this Computer, and the parts it has reached',
  requires: [Cloud, Launcher],
  model: {
    cloud: Schema.NullOr(CheckedAbout),
    launcher: Schema.NullOr(CheckedAbout),
    launcherKnowsReady: Schema.Boolean,
    tries: Schema.Struct({
      cloud: Schema.Finite,
      launcher: Schema.Finite,
      ready: Schema.Finite,
    }),
  },
  message: {
    CloudReached: { part: CheckedAbout },
    CloudNotReached: {},
    LauncherReached: { part: CheckedAbout },
    LauncherNotReached: {},
    ReadyReported: {},
    ReadyNotReported: {},
  },
});
