import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Theme, Tone } from '@kestack/connect-plugin/sandbox-api';
import type { HostWires, PluginPage } from '@kestack/connect-plugin/ui';
import { PluginLinks } from '@kestack/connect-plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import {
  NOTHING_SAVED,
  Saved,
  SavedReplica,
} from '../../../../logic/shared/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import {
  type From,
  Plugins,
} from '../../../../../services/plugins/contract/index.ts';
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

const SandboxPage = Schema.Struct({
  token: Schema.String,
  document: Schema.String,
});

export const PluginHostShape = Actor.define('PluginHost', {
  description:
    'One Plugin’s page in the App: an official Plugin’s from Connect Cloud’s registry, drawn in the App’s own page over every Computer; a Computer’s own Plugin from that Computer’s registry, drawn in a sandboxed iframe unless the User trusts it',
  requires: [
    Account,
    Cloud,
    Navigation,
    PluginLinks,
    Plugins,
    Reach,
    Sandboxes,
    SavedReplica,
    Store,
  ],
  input: Schema.Struct({
    plugin: Schema.String,
    computer: Schema.NullOr(Schema.String),
  }),
  props: { at: Schema.String },
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  model: {
    plugin: Schema.String,
    computer: Schema.NullOr(Schema.String),
    loaded: Schema.NullOr(Schema.String).annotate({
      description:
        'The release key that mounted, page and failed belong to: they stand only while it is the current release',
    }),
    mounted: Schema.NullOr(Schema.String),
    page: Schema.NullOr(SandboxPage),
    failed: Schema.NullOr(Schema.String),
    reads: Schema.Finite,
    theme: Theme,
    palette: Schema.String,
    question: Schema.NullOr(Question),
    answered: Schema.NullOr(
      Schema.Struct({ id: Schema.String, yes: Schema.Boolean }),
    ),
    notes: Schema.Array(Note),
    asking: Schema.Boolean,
  },
  message: {
    Mounted: { release: Schema.String, key: Schema.String },
    PageRead: { release: Schema.String, ...SandboxPage.fields },
    LoadFailed: { release: Schema.String, why: Schema.String },
    ThemeSeen: { theme: Theme, palette: Schema.String },
    Moved: { path: Schema.String, replace: Schema.Boolean },
    Asked: { question: Question },
    Answered: Schema.Struct({
      id: Schema.String,
      yes: Schema.Boolean,
    }).annotate({
      description:
        'Answer the question the Plugin asked, by its id from model.question: yes does what it asked, no leaves things as they are',
    }),
    Noted: { note: Note },
    NoteGone: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Dismiss a message the Plugin showed, by its id',
    }),
    Reloaded: Schema.Struct({}).annotate({
      description: 'Load the Plugin’s page again and start it afresh',
    }),
    TrustAsked: Schema.Struct({}).annotate({
      description:
        'Ask whether to trust this Computer’s own Plugin: trusted, it is drawn in the App’s own page instead of a sandbox',
    }),
    TrustAnswered: Schema.Struct({ yes: Schema.Boolean }).annotate({
      description:
        'Answer the question TrustAsked opened: yes trusts the Plugin on this Computer, kept in Connect Cloud for every device',
    }),
    TrustDropped: Schema.Struct({}).annotate({
      description:
        'Stop trusting this Computer’s own Plugin: it is drawn in a sandbox again',
    }),
  },
});

export interface Mounted {
  readonly page: PluginPage;
  readonly css: string | null;
  readonly wires: HostWires;
}

export type Mode = 'component' | 'iframe';

export interface Release {
  readonly mode: Mode;
  readonly from: From;
  readonly hash: string;
  readonly key: string;
}

export type Screen =
  | { readonly _tag: 'Away'; readonly computer: string }
  | { readonly _tag: 'Missing' }
  | { readonly _tag: 'NoPage' }
  | { readonly _tag: 'Untrusted' }
  | { readonly _tag: 'Starting'; readonly line: string | null }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Loading' }
  | {
      readonly _tag: 'Sandboxed';
      readonly token: string;
      readonly document: string;
    }
  | { readonly _tag: 'Drawn'; readonly mounted: Mounted };
