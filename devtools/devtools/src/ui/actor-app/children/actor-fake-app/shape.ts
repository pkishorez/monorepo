import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { KnownFakeApps } from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app running in fake mode, beside the Panel that plays its Scenes and changes its fake world',
  requires: [DevtoolsServer, KnownFakeApps, Navigation],
  props: { id: Schema.String },
  data: { known: KnownFakeApps.data },
  model: { unstopped: Schema.NullOr(Schema.String) },
  state: {
    Running: {},
    Rebuilding: { folder: Schema.String, line: Schema.String },
    Failed: { folder: Schema.String, message: Schema.String },
    Stopping: {},
  },
  message: {
    RebuildAsked: Schema.Struct({}).annotate({
      title: 'Rebuild',
      description:
        'Builds the app again from its folder; the build before it runs until the new one is ready',
    }),
    RebuildCancelled: Schema.Struct({}).annotate({
      title: 'Cancel the build',
      description: 'Ends the build under way; the app runs on as it was',
    }),
    Progressed: { line: Schema.String },
    Rebuilt: {},
    Refused: { message: Schema.String },
    Dismissed: Schema.Struct({}).annotate({
      title: 'Dismiss',
      description: 'Puts a failed build away',
    }),
    StopAsked: Schema.Struct({}).annotate({
      title: 'Stop the app',
      description: 'Stops the app and deletes its build and goes to Fake Apps',
    }),
    Stopped: {},
    StopRefused: { message: Schema.String },
  },
});
