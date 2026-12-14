import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { SharedLink } from '@kestack/connect-host-contract';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { Frames } from '../../../../../../../services/frames/contract/index.ts';
import { Pages } from '../../../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../../../services/phone/contract/index.ts';

export const Standing = Schema.Literals([
  'running',
  'starting',
  'failed',
  'offline',
  'stopped',
]);
export type Standing = typeof Standing.Type;

export const PluginTabShape = Actor.define('PluginTab', {
  description:
    'One app’s own page in a frame the Hub mounts: in a browser a sandboxed page the Hub builds from the files Cloud lists, on the phone the copy the phone downloaded and keeps. It shows once the page has drawn, stays while another tab shows and while the app restarts, takes a new Version by itself, and says why when it can’t open',
  requires: [Pages, Frames, Cloud, Phone],
  input: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  props: {
    title: Schema.String,
    chat: Schema.NullOr(Schema.String),
    standing: Standing,
    links: Schema.Array(SharedLink),
    places: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        computer: Schema.String,
        online: Schema.Boolean,
        line: Schema.String,
        tone: Schema.Literals(['ready', 'busy', 'failed', 'idle']),
        why: Schema.NullOr(Schema.String),
      }),
    ),
  },
  model: Schema.Struct({
    plugin: Schema.String,
    account: Schema.String,
    local: Schema.Boolean,
    version: Schema.NullOr(Schema.String),
    tries: Schema.Finite,
    reloading: Schema.Boolean,
    refused: Schema.NullOr(Schema.String),
  }),
  state: {
    Finding: {},
    Building: {},
    Installing: {},
    NotInstalled: { why: Schema.String },
    Loading: { url: Schema.String, heard: Schema.Boolean },
    Shown: { url: Schema.String },
    Failed: { url: Schema.String, why: Schema.String },
  },
  message: {
    Found: { local: Schema.Boolean },
    PageBuilt: { url: Schema.String, version: Schema.String },
    PageKept: { url: Schema.String },
    PageMissing: { why: Schema.String },
    Reframed: { url: Schema.String },
    Loaded: {},
    PageOpening: {},
    PageDrawn: {},
    PageFailed: { why: Schema.String },
    PageFills: { fills: Schema.Boolean },
    PageAskedSettings: {},
    PageTookLink: { id: Schema.String },
    Retried: Schema.Struct({}).annotate({
      description:
        'Open the app’s page again after it could not open, asking Cloud for it again, or downloading it again on the phone when it never downloaded',
    }),
    ReloadChosen: Schema.Struct({}).annotate({
      description:
        'Reload the app on every online Computer where it isn’t working: its setup checks run again there, and it starts if they pass',
    }),
    ReloadEnded: { refused: Schema.NullOr(Schema.String) },
    ComputersChosen: Schema.Struct({}).annotate({
      description: 'Leave this app for the Computers tab',
    }),
  },
  emits: {
    ComputersChosen: {},
    Filled: { fills: Schema.Boolean },
    SettingsAsked: {},
    LinkTaken: { id: Schema.String },
  },
});
