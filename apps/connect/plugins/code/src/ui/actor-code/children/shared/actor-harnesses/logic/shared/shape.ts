import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { Harness, HarnessCard } from '@kestack/connect-plugin-code/api';

export const Doing = Schema.Literals(['enabling', 'disabling', 'testing']);
export type Doing = typeof Doing.Type;

export const Test = Schema.Union([
  Schema.TaggedStruct('Replied', { reply: Schema.String }),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);
export type Test = typeof Test.Type;

export const OnHarness = Schema.Struct({
  key: Schema.String,
  harness: Harness,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const HarnessesShape = Actor.define('Harnesses', {
  description:
    'The harness cards of one code Instance’s Computer: Claude Code, Codex and Antigravity, each found and signed in, not signed in, or not installed; enabled or not, and tested with a one-line prompt.',
  requires: [ConnectUiHost],
  input: Schema.Struct({ key: Schema.String }),
  props: Schema.Struct({ place: Schema.String, writable: Schema.Boolean }),
  model: {
    key: Schema.String,
    cards: Schema.NullOr(Schema.Array(HarnessCard)),
    unlisted: Schema.NullOr(Schema.String),
    doing: Schema.Record(Schema.String, Doing),
    tests: Schema.Record(Schema.String, Test),
    problems: Schema.Record(Schema.String, Schema.String),
    checking: Schema.Boolean,
  },
  message: {
    EnableAsked: asked(
      { harness: Harness },
      'Enable this harness on this Computer, so new Sessions may use it; only one found and signed in',
    ),
    DisableAsked: asked(
      { harness: Harness },
      'Disable this harness on this Computer; its Sessions stay',
    ),
    TestAsked: asked(
      { harness: Harness },
      'Run a one-line prompt on this enabled harness and show its reply or error',
    ),
    CheckAsked: asked(
      {},
      'Look again on this Computer for each harness: whether it is installed and signed in',
    ),
    RetryAsked: asked({}, 'Try again to read the harness cards'),
    CardsListed: { cards: Schema.Array(HarnessCard) },
    CardsUnlisted: { why: Schema.String },
    Enabled: { args: OnHarness, failed: Schema.NullOr(Schema.String) },
    Disabled: { args: OnHarness, failed: Schema.NullOr(Schema.String) },
    Tested: { args: OnHarness, test: Test },
    Checked: { failed: Schema.NullOr(Schema.String) },
  },
});
