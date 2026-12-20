import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChosenPreferences,
  KnownFakeApps,
  Preferences,
  preference,
} from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

export const PresetSchema = Schema.Literals([
  'fit',
  'phone',
  'tablet',
  'laptop',
]);

const SizeSchema = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
});

const AppWindowSchema = Schema.Struct({
  preset: Schema.NullOr(PresetSchema),
  size: Schema.NullOr(SizeSchema),
});

export const AppWindow = preference('fake-app-window', AppWindowSchema, {
  preset: 'fit',
  size: null,
});

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app in fake mode, beside the Panel that plays its Scenes and changes its fake world; it builds the app first when DevTools has no build of it',
  requires: [
    DevtoolsServer,
    ...Replica.requires(KnownFakeApps, ChosenPreferences, Preferences),
  ],
  props: { id: Schema.String },
  data: { known: KnownFakeApps.data, preferences: ChosenPreferences.data },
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
    WindowChosen: AppWindowSchema.annotate({
      title: 'Size the window',
      description:
        'Sizes the app’s window to a preset, or to a size dragged to; null fits the room. Kept on this device for every Fake App',
    }),
    Dismissed: Schema.Struct({}).annotate({
      title: 'Dismiss',
      description: 'Puts a failed build away',
    }),
  },
});
