import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import {
  FakeAppShots,
  KnownFakeApps,
  OpenTabs,
} from '../../../../../replica/index.js';
import {
  AskedShotsSchema,
  ShotSizeSchema,
} from '../../../../../../server/rpc/contract/index.js';
import { DevtoolsServer } from '../../../../../services/devtools-server/contract/index.js';

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app running in fake mode: the tabs it is open in, and a picture of each of its Stories',
  requires: [DevtoolsServer, KnownFakeApps, OpenTabs, FakeAppShots, Navigation],
  props: { id: Schema.String },
  data: {
    known: KnownFakeApps.data,
    open: OpenTabs.data,
    shots: FakeAppShots.data,
  },
  model: {
    unstopped: Schema.NullOr(Schema.String),
    untaken: Schema.NullOr(Schema.String),
    size: ShotSizeSchema,
    unfolded: Schema.Array(Schema.String),
  },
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
    ShotsAsked: Schema.Struct(AskedShotsSchema.fields).annotate({
      title: 'Take pictures',
      description:
        'Takes a picture of every Story, on a phone and a desktop, or of one Story, alone or with those after it',
    }),
    ShotsEndAsked: Schema.Struct({}).annotate({
      title: 'Stop taking pictures',
      description: 'Stops taking pictures and keeps those there are',
    }),
    ShotsAnswered: { refused: Schema.NullOr(Schema.String) },
    TabOpened: Schema.Struct({ name: Schema.String }).annotate({
      title: 'Control an open tab',
      description: 'Opens the DevTools of one tab the app is open in',
    }),
    OpeningFolded: Schema.Struct({
      opening: Schema.String,
      isOpen: Schema.Boolean,
    }).annotate({
      title: 'Show or hide the screens of one opening',
      description:
        'Unfolds or folds the pictures of one way the app opens, and of all that follows, by the id of its first Story',
    }),
    SizeChosen: Schema.Struct({ size: ShotSizeSchema }).annotate({
      title: 'Choose a size',
      description: 'Shows the pictures of a phone or of a desktop',
    }),
    WentBack: Schema.Struct({}).annotate({
      title: 'Back to the app',
      description: 'Goes back from a tab',
    }),
  },
});
