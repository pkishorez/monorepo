import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Versions } from '../../../../../../../services/versions/contract/index.ts';

const Build = Schema.Struct({
  commit: Schema.NullOr(Schema.String),
  at: Schema.NullOr(Schema.String),
});

const Update = Schema.Literals([
  'Unsupported',
  'Installing',
  'Ready',
  'UpdateReady',
  'Updating',
]);

const Found = {
  running: Build,
  live: Schema.NullOr(Build),
  update: Update,
};

export const VersionShape = Actor.define('Version', {
  description:
    'The build of Connect this page runs, the one Connect Cloud serves now, and whether the installed app has a newer one waiting to reload into',
  requires: [Versions],
  state: {
    Checking: {},
    Seen: Found,
  },
  message: {
    Found,
    ReloadChosen: Schema.Struct({}).annotate({
      description:
        'Reload Connect into its newest build: the one the installed app has waiting, or else the one Connect Cloud serves now',
    }),
  },
});
