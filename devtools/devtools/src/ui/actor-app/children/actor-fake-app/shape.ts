import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KnownFakeApps } from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app in fake mode, beside the Panel that plays its Scenes and changes its fake world; it builds the app first when DevTools has no build of it',
  requires: [DevtoolsServer, KnownFakeApps],
  props: { id: Schema.String },
  data: { known: KnownFakeApps.data },
  state: {
    Opening: {},
    Running: {},
    Rebuilding: { folder: Schema.String, line: Schema.String },
    Failed: { folder: Schema.String, message: Schema.String },
  },
  message: {
    Opened: { folder: Schema.NullOr(Schema.String) },
    RebuildAsked: Schema.Struct({}).annotate({
      title: 'Rebuild',
      description:
        'Builds the app again from its folder; the build before it serves until the new one is ready',
    }),
    RebuildCancelled: Schema.Struct({}).annotate({
      title: 'Cancel the build',
      description: 'Ends the build under way; the build before it serves on',
    }),
    Progressed: { line: Schema.String },
    Rebuilt: {},
    Refused: { message: Schema.String },
    Dismissed: Schema.Struct({}).annotate({
      title: 'Dismiss',
      description: 'Puts a failed build away',
    }),
  },
});
