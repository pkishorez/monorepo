import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { Browser } from '@kestack/connect-plugin-video/api';
import { Block, VideoReplica } from '../../../../../../logic/shared/index.ts';

export const SetupSteps = Replica.read('SetupSteps', {
  uses: [VideoReplica],
  args: Schema.Struct({ key: Schema.String }),
  query:
    ({ key }) =>
    (q) =>
      q
        .from({ step: VideoReplica.at(key).setup })
        .orderBy(({ step }) => step.at, 'asc'),
});

export const KeyArgs = Schema.Struct({ key: Schema.String });

export const CookiesArgs = Schema.Struct({
  key: Schema.String,
  browser: Browser,
});

export const Busy = Schema.Literals(['retry', 'cookies']);

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const InstanceSetupShape = Actor.define('InstanceSetup', {
  description:
    'The Setup of one video Instance as this device saved it: its four stages while it is not ready, what blocks it and how to fix it, and the browser yt-dlp may take YouTube’s sign-in from.',
  requires: [PluginLinks, VideoReplica],
  input: Schema.Struct({ key: Schema.String }),
  props: Schema.Struct({
    computerName: Schema.String,
    name: Schema.String,
    block: Schema.NullOr(Block),
  }),
  model: {
    key: Schema.String,
    sheet: Schema.Boolean,
    browser: Schema.NullOr(Browser),
    busy: Schema.NullOr(Busy),
    problem: Schema.NullOr(Schema.String),
  },
  data: { steps: SetupSteps.result },
  message: {
    SheetOpened: asked(
      {},
      'Ask whether yt-dlp may use a browser’s YouTube sign-in on this Computer; nothing changes until it is answered',
    ),
    SheetClosed: asked(
      {},
      'Close the browser sign-in question without changing anything ("Not now")',
    ),
    BrowserPicked: asked(
      { browser: Browser },
      'Pick the browser whose YouTube sign-in yt-dlp uses; only one the Computer has is offered',
    ),
    CookiesAsked: asked(
      {},
      'Let yt-dlp use the picked browser’s YouTube sign-in on this Computer; refused while it or this device is offline',
    ),
    RetryAsked: asked(
      {},
      'Check this Computer again for the tools Setup found missing ("Check again"); refused while it or this device is offline',
    ),
    ProblemDismissed: asked({}, 'Hide what went wrong with the last request'),
    Ended: { busy: Busy, failed: Schema.NullOr(Schema.String) },
  },
});
