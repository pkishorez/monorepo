import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Inbox } from '../../../../../../../../../server/rpc/contract/index.ts';
import { Vault } from '../../../../../../../../../services/vault/contract/index.ts';

export const Reader = Schema.Struct({
  account: Schema.String,
  name: Schema.String,
  email: Schema.String,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ForYouShape = Actor.define('ForYou', {
  description:
    'The letters other people share with the author by email: each invite to accept or decline, then every sender’s letters, sealed until their day and read here once open.',
  requires: [Vault],
  input: Reader,
  model: {
    reader: Reader,
    answered: Schema.Array(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  state: {
    Listing: {},
    Reading: { from: Schema.String, id: Schema.String },
  },
  data: {
    inbox: { schema: Inbox },
  },
  message: {
    AcceptChosen: asked(
      { from: Schema.String },
      'Accept the invite from this sender, by their id: every letter they share with you shows here, now and later, each sealed until its day',
    ),
    DeclineChosen: asked(
      { from: Schema.String },
      'Decline the invite from this sender, by their id: nothing they share shows here',
    ),
    AnswerEnded: { from: Schema.String, failed: Schema.NullOr(Schema.String) },
    LetterChosen: asked(
      { from: Schema.String, id: Schema.String },
      'Read an open letter shared with you, by its sender’s id and its own',
    ),
    ReaderClosed: asked({}, 'Put the letter down and go back to the list'),
  },
});
