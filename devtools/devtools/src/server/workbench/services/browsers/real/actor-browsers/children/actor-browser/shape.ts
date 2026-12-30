import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { BrowserKind } from '../../../../../../rpc/workbench/contract/index.js';
import { Addresses } from '../../../../../addresses/contract/index.js';
import { Playwright } from '../../../../../playwright/contract/index.js';
import type { OpenPage } from '../../../../../playwright/contract/index.js';

export const Chosen = Schema.Struct({
  id: Schema.String,
  folder: Schema.String,
  number: Schema.Number,
  kind: BrowserKind,
  url: Schema.String,
  port: Schema.Number,
  scenario: Schema.NullOr(
    Schema.String.annotate({
      description: 'The run of the Scenario it is for',
    }),
  ),
  profile: Schema.NullOr(
    Schema.String.annotate({
      description:
        'The folder it keeps a sign-in in; without one it starts with nothing',
    }),
  ),
  log: Schema.String,
});

export type Chosen = typeof Chosen.Type;

const Page = Schema.declare(
  (value: unknown): value is OpenPage =>
    typeof value === 'object' && value !== null,
).annotate({ description: 'The page it has open, and what it can do' });

export const BrowserShape = Actor.define('Browser', {
  description:
    'One browser of a running web app, by its number: opened without a window, until it is closed or ends by itself',
  requires: [Addresses, Playwright],
  input: { chosen: Chosen },
  model: { chosen: Chosen, url: Schema.String },
  state: {
    Opening: {},
    Downloading: {},
    Open: { page: Page },
    Closing: {},
    Failed: { problem: Schema.String },
  },
  message: {
    DownloadNeeded: {},
    Downloaded: {},
    Opened: { page: Page },
    Moved: { url: Schema.String },
    CloseAsked: {},
    Ended: { problem: Schema.String },
  },
  emits: { Went: {} },
  operations: {
    close: { args: {}, result: Schema.Void },
    settle: { args: {}, result: Schema.Void },
  },
});
