import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Profile } from '../../../../../server/rpc/contract/index.ts';
import { Time } from '../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../services/vault/contract/index.ts';

export const ProfileShape = Actor.define('Profile', {
  description:
    'An author’s public page, as anyone sees it: the letters they made public, each one’s words once its day has come, and the day the others open.',
  requires: [Vault, Time],
  input: Schema.Struct({ handle: Schema.String }),
  model: { handle: Schema.String },
  state: {
    Loading: {},
    Shown: { profile: Profile },
    Missing: {},
    Unreachable: { reason: Schema.String },
  },
  message: {
    Found: { profile: Profile },
    Missed: {},
    Refused: { reason: Schema.String },
    RetryChosen: Schema.Struct({}).annotate({
      description: 'Ask the vault for this page again',
    }),
  },
});
