import { Schema } from 'effect';

const SignedIn = Schema.Struct({
  email: Schema.NullOr(Schema.String),
  plan: Schema.NullOr(Schema.String),
  left: Schema.Finite,
  takenAway: Schema.Array(Schema.String),
  isBroken: Schema.Boolean,
});

const ClaudeCode = Schema.Literals(['Missing', 'Old', 'OldElsewhere', 'New']);

const when = Schema.optional(Schema.String);

const Said = Schema.Struct({
  says: Schema.String,
  atOnce: Schema.optional(Schema.Boolean),
  when,
});

const Thought = Schema.Struct({ thinks: Schema.String, when });

const Ran = Schema.Struct({
  runs: Schema.String,
  prints: Schema.optional(Schema.String),
  isError: Schema.optional(Schema.Boolean),
  when,
});

const UsedApp = Schema.Struct({
  uses: Schema.String,
  args: Schema.optional(Schema.Record(Schema.String, Schema.Json)),
  when,
});

const AskedUser = Schema.Struct({
  asks: Schema.Array(
    Schema.Struct({
      question: Schema.String,
      options: Schema.Array(
        Schema.Struct({
          label: Schema.String,
          description: Schema.optionalKey(Schema.String),
        }),
      ),
      isMany: Schema.optionalKey(Schema.Boolean),
    }),
  ),
  when,
});

const Played = Schema.Struct({ plays: Schema.String, when });

const Broke = Schema.Struct({ fails: Schema.String, when });

export const Part = Schema.Union([
  Said,
  Thought,
  Ran,
  UsedApp,
  AskedUser,
  Played,
  Broke,
]);

export type Part = typeof Part.Type;

export const State = Schema.Struct({
  accounts: Schema.Record(Schema.String, SignedIn),
  claudeCode: ClaudeCode,
  downloads: Schema.Boolean,
  answers: Schema.Array(Schema.Array(Part)),
  handed: Schema.Array(Schema.String),
  pictures: Schema.Finite,
  checksHeld: Schema.Boolean,
  startsHeld: Schema.Boolean,
  repliesHeld: Schema.Boolean,
  asksFirst: Schema.Boolean,
  codesRefused: Schema.Boolean,
  signInsHeld: Schema.Boolean,
});

export type State = typeof State.Type;

export type SignedIn = typeof SignedIn.Type;
