import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Versions } from '../../../../../../../../../../../services/versions/contract/index.ts';

const Build = Schema.Struct({
  id: Schema.NullOr(Schema.String),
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
    'The build of Connect this page runs, the one Cloud serves now, and where the installed app is in taking a newer one: it reloads into it by itself, asking nothing',
  requires: [Versions],
  state: {
    Checking: {},
    Seen: Found,
  },
  message: {
    Found,
  },
});
