import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { KnownFakeApps, OpenTabs } from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

const Id = { id: Schema.String };

export const FakeAppsShape = Actor.define('FakeApps', {
  description:
    'Every app DevTools keeps, one for each folder: opening one, adding one from a folder, building one again in place and removing one; and every tab open now',
  requires: [DevtoolsServer, KnownFakeApps, OpenTabs, Navigation],
  data: { known: KnownFakeApps.data, open: OpenTabs.data },
  model: {
    rebuilding: Schema.Array(Schema.String),
    unbuilt: Schema.NullOr(
      Schema.Struct({ id: Schema.String, message: Schema.String }),
    ),
    removing: Schema.NullOr(Schema.String),
  },
  state: {
    Idle: {},
    Choosing: { refused: Schema.NullOr(Schema.String) },
    Adding: { folder: Schema.String },
  },
  message: {
    StartAsked: Schema.Struct({}).annotate({
      title: 'Add an app',
      description: 'Asks which folder to add an app from',
    }),
    FolderChosen: Schema.Struct({ folder: Schema.String }).annotate({
      title: 'Choose a folder',
      description:
        'Adds the app of a folder, an absolute path, and opens it, where it is built',
    }),
    Dismissed: Schema.Struct({}).annotate({
      title: 'Dismiss',
      description: 'Closes the question of which folder',
    }),
    Added: Id,
    Refused: { message: Schema.String },
    RebuildAsked: Schema.Struct(Id).annotate({
      title: 'Rebuild',
      description:
        'Builds an app again from its folder, here; the build before it serves until the new one is ready',
    }),
    Rebuilt: Id,
    RebuildRefused: { id: Schema.String, message: Schema.String },
    RemoveAsked: Schema.Struct(Id).annotate({
      title: 'Remove',
      description:
        'Forgets an app and deletes its build; asks first when a tab has it open',
    }),
    RemoveConfirmed: Schema.Struct({}).annotate({
      title: 'Remove it',
      description: 'Removes the app it asked about',
    }),
    RemoveCancelled: Schema.Struct({}).annotate({
      title: 'Keep it',
      description: 'Keeps the app it asked about',
    }),
    Removed: {},
  },
});
