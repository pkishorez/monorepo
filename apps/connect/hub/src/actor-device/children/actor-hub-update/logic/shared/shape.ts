import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Versions } from '../../../../../services/versions/contract/index.ts';

const Build = Schema.Struct({
  id: Schema.NullOr(Schema.String),
  commit: Schema.NullOr(Schema.String),
  at: Schema.NullOr(Schema.String),
});

export const HubUpdateShape = Actor.define('HubUpdate', {
  description:
    'Keeps the Hub the phone app runs up to date: it looks for a newer Hub Cloud serves, downloads it beside the running one within a time limit, and moves into it when the User asks or once the app is in the background. In a browser the browser does this',
  requires: [Versions],
  state: {
    Starting: {},
    Unsupported: {},
    Checking: { running: Build },
    Current: { running: Build, live: Schema.NullOr(Build) },
    Installing: { running: Build, live: Build },
    Ready: { running: Build, live: Build },
    Updating: { running: Build, live: Build },
    Failed: {
      running: Build,
      live: Schema.NullOr(Build),
      step: Schema.Literals(['download', 'restart']),
      why: Schema.String,
    },
  },
  message: {
    Started: { running: Build },
    BrowserFound: {},
    Looked: { live: Schema.NullOr(Build) },
    Installed: { build: Build },
    InstallFailed: { why: Schema.String },
    WentAway: {},
    RestartChosen: Schema.Struct({}).annotate({
      description:
        'Moves into the newer Hub the phone has downloaded, now. The page reloads where it was.',
    }),
    UpdateFailed: { why: Schema.String },
    Waited: {},
  },
});
