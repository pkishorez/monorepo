import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Time } from '../../../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../../../services/vault/contract/index.ts';
import { LettersReplica } from '../../../../logic/shared/index.ts';

export const AccountLetters = Replica.read('AccountLetters', {
  uses: [LettersReplica],
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }) =>
    (q) =>
      q
        .from({ letter: LettersReplica.at(account).letters })
        .orderBy(({ letter }) => letter.writtenAt, 'desc'),
});

export const Draft = Schema.Struct({
  id: Schema.NullOr(Schema.String),
  to: Schema.String,
  body: Schema.String,
  opensAt: Schema.Finite,
  public: Schema.Boolean,
  recipients: Schema.Array(Schema.String),
});
export type Draft = typeof Draft.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const LettersShape = Actor.define('Letters', {
  description:
    'The author’s letters, kept on this device and in step with the vault as it changes anywhere: write one, choose the day it opens, whether it is public and the emails it is shared with, change one, or remove one. Above them, the letters other people share with the author.',
  requires: [LettersReplica, Vault, Time],
  input: Schema.Struct({
    account: Schema.String,
    name: Schema.String,
    email: Schema.String,
  }),
  model: {
    account: Schema.String,
    name: Schema.String,
    email: Schema.String,
    saving: Schema.Number,
    problem: Schema.NullOr(Schema.String),
  },
  state: {
    Reading: {},
    Writing: {
      ...Draft.fields,
      recipient: Schema.String,
      refused: Schema.NullOr(Schema.String),
    },
  },
  data: {
    letters: AccountLetters.result,
    now: { schema: Schema.Finite, initial: 0 },
  },
  message: {
    WriteChosen: asked({}, 'Start a new letter to someone'),
    LetterChosen: asked(
      { id: Schema.String },
      'Open one of the letters, by its id, to read it again or change it',
    ),
    ToTyped: asked(
      { to: Schema.String },
      'Say who the open letter is for, as they would recognize themselves: Mom, Sam, my dear Ana',
    ),
    BodyTyped: asked(
      { body: Schema.String },
      'Write the open letter’s words, replacing all that was there',
    ),
    OpensAtChosen: asked(
      { opensAt: Schema.Finite },
      'Choose when the open letter opens, as epoch milliseconds, up to fifty years ahead: a moment already past opens it at once. It can change any time, even after it opened',
    ),
    PublicChosen: asked(
      { public: Schema.Boolean },
      'List the open letter on the author’s public page, or take it off: its words show there only once it opens',
    ),
    RecipientTyped: asked(
      { recipient: Schema.String },
      'Type an email to share the open letter with, before adding it',
    ),
    RecipientAdded: asked(
      { email: Schema.String },
      'Share the open letter with this email once it is kept: they are invited to read your letters the first time, and see it, sealed until its day, once they accept. Never your own email',
    ),
    RecipientRemoved: asked(
      { email: Schema.String },
      'Stop sharing the open letter with this email once it is kept',
    ),
    SaveChosen: asked(
      {},
      'Keep the open letter in the vault, adding the email still typed; a new letter gets a link of its own to send its person',
    ),
    DiscardChosen: asked(
      {},
      'Close the open letter without keeping what changed',
    ),
    RemoveChosen: asked(
      { id: Schema.String },
      'Remove a letter for good, by its id: its link stops working at once',
    ),
    SaveEnded: { failed: Schema.NullOr(Schema.String), draft: Draft },
    RemoveEnded: { failed: Schema.NullOr(Schema.String) },
  },
});
