import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { CustomPlugin } from '@kestack/connect/computer';
import { Theme, Tone } from '@kestack/connect/plugin/custom';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { NOTHING_SAVED, Saved } from '../../../../logic/shared/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';
import { Sandboxes } from '../../../../../services/sandboxes/contract/index.ts';

export const Question = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  confirm: Schema.String,
  destructive: Schema.Boolean,
});
export type Question = typeof Question.Type;

export const Note = Schema.Struct({
  id: Schema.String,
  text: Schema.String,
  tone: Tone,
});

const Page = Schema.Struct({
  hash: Schema.String,
  token: Schema.String,
  document: Schema.String,
});

export const SandboxShape = Actor.define('Sandbox', {
  description:
    'One Custom Plugin’s page on one Computer, drawn in a sandboxed iframe with no network of its own: its page read from its Computer, served the Sandbox API, and its own calls relayed to its Plugin Server',
  requires: [Account, Reach, Navigation, Sandboxes],
  input: Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
  props: { at: Schema.String },
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  model: {
    computer: Schema.String,
    plugin: Schema.String,
    custom: Schema.NullOr(CustomPlugin),
    listed: Schema.Boolean,
    page: Schema.NullOr(Page),
    failed: Schema.NullOr(Schema.String),
    reads: Schema.Finite,
    theme: Theme,
    palette: Schema.String,
    question: Schema.NullOr(Question),
    answered: Schema.NullOr(
      Schema.Struct({ id: Schema.String, yes: Schema.Boolean }),
    ),
    notes: Schema.Array(Note),
  },
  message: {
    Listed: { custom: Schema.NullOr(CustomPlugin) },
    PageRead: Page,
    PageFailed: { why: Schema.String },
    ThemeSeen: { theme: Theme, palette: Schema.String },
    Moved: { path: Schema.String, replace: Schema.Boolean },
    Asked: { question: Question },
    Answered: Schema.Struct({
      id: Schema.String,
      yes: Schema.Boolean,
    }).annotate({
      description:
        'Answer the question the Custom Plugin asked, by its id from model.question: yes does what it asked, no leaves things as they are',
    }),
    Noted: { note: Note },
    NoteGone: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Dismiss a message the Custom Plugin showed, by its id',
    }),
    Reloaded: Schema.Struct({}).annotate({
      description:
        'Read the Custom Plugin’s page from its Computer again and start it afresh',
    }),
  },
});
