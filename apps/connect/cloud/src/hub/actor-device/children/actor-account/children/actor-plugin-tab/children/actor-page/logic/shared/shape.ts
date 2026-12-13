import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../../services/cloud/contract/index.ts';
import { Frames } from '../../../../../../../../../services/frames/contract/index.ts';
import { Pages } from '../../../../../../../../../services/pages/contract/index.ts';

export const Kept = Schema.Struct({
  url: Schema.String,
  version: Schema.String,
  installedAt: Schema.Finite,
});
export type Kept = typeof Kept.Type;

export const PageShape = Actor.define('Page', {
  description:
    'The copy of one app’s page this phone downloaded and keeps: it downloads one when there is none, checks for and takes a newer one when the page asks or the app’s Computers move to another Version, and says why when it can’t',
  requires: [Pages, Frames, Cloud],
  input: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  model: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  state: {
    Recovering: {},
    Installing: {},
    Missing: { why: Schema.String },
    Installed: { kept: Kept, acted: Schema.NullOr(Schema.String) },
    Checking: { kept: Kept },
    Newer: { kept: Kept, newer: Schema.String },
    Updating: { kept: Kept, versions: Schema.NullOr(Schema.String) },
    Failed: { kept: Kept, why: Schema.String },
  },
  message: {
    Recovered: { kept: Schema.NullOr(Kept) },
    Downloaded: { kept: Kept },
    DownloadFailed: { why: Schema.String },
    CheckAsked: {},
    Checked: { served: Schema.String },
    CheckFailed: { why: Schema.String },
    UpdateAsked: {},
    VersionsMoved: { versions: Schema.String },
  },
  emits: {
    Kept: { url: Schema.String },
    Updated: { url: Schema.String },
    Missing: { why: Schema.String },
  },
});
