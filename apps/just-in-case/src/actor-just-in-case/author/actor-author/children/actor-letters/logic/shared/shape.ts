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
});
export type Draft = typeof Draft.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const LettersShape = Actor.define('Letters', {
  description:
    'The author’s letters, kept on this device and in step with the vault as it changes anywhere: write one, change one, or remove one.',
  requires: [LettersReplica, Vault, Time],
  input: Schema.Struct({ account: Schema.String }),
  model: {
    account: Schema.String,
    saving: Schema.Number,
    problem: Schema.NullOr(Schema.String),
  },
  state: {
    Reading: {},
    Writing: Draft.fields,
  },
  data: { letters: AccountLetters.result },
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
    SaveChosen: asked(
      {},
      'Keep the open letter in the vault; a new letter gets a link of its own to send its person',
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
