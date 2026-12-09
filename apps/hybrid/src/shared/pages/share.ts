import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { Share, type ShareSupport } from '@kestack/capability-share';
import { about } from './metadata/index.ts';
import { SupportShown } from './records/index.ts';

/*
 * Share: the words and link to share, and one button that opens the
 * system's share sheet, or copies them where there is none.
 */

export const Outcome = Schema.Literals(['Shared', 'Copied', 'Cancelled']);

const shown = (support: ShareSupport): SupportShown =>
  support._tag === 'ShareSheet'
    ? { level: 'ready', variant: support._tag, detail: support.via }
    : { level: 'limited', variant: support._tag, detail: 'Clipboard' };

const share = Command.make('share', {
  args: Schema.Struct({ text: Schema.String, url: Schema.String }),
  run: ({ text, url }) =>
    Effect.gen(function* () {
      const support = yield* (yield* Share).support;
      const content = { title: 'Hybrid', text, url };
      if (support._tag === 'ShareSheet') {
        yield* support.share(content);
        return { _tag: 'Finished' as const, outcome: 'Shared' as const };
      }
      yield* support.copy(content);
      return { _tag: 'Finished' as const, outcome: 'Copied' as const };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed(
          error.reason === 'Cancelled'
            ? { _tag: 'Finished' as const, outcome: 'Cancelled' as const }
            : { _tag: 'Failed' as const, reason: error.message },
        ),
      ),
    ),
});

export const SharePage = Page.define({
  path: '/share',
  requires: [Share],
  metadata: about(
    '/share',
    'Share',
    'Share what the person is looking at through the system’s share sheet, or copy it where there is none.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    text: Schema.String,
    url: Schema.String,
    outcome: Schema.NullOr(Outcome),
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    Read: { support: SupportShown },
    TextTyped: Schema.Struct({ text: Schema.String }).annotate({
      description: 'Type the words to share',
    }),
    UrlTyped: Schema.Struct({ url: Schema.String }).annotate({
      description: 'Type the link to share',
    }),
    SharePressed: Schema.Struct({}).annotate({
      description:
        'Share the words and link, or copy them where there is no share sheet',
    }),
    Finished: { outcome: Outcome },
    Failed: { reason: Schema.String },
  },
});

export const ShareLive = SharePage.build({
  init: () => ({
    model: {
      support: null,
      text: 'One app on the web, Android, iOS and the desktop.',
      url: 'https://hybrid.kishore.app',
      outcome: null,
      failure: null,
    },
  }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(Share, (service) => service.support),
          (support) => self.send({ _tag: 'Read', support: shown(support) }),
        ),
    },
  },
  on: {
    Read: ({ support }) => ({ model: { support } }),
    TextTyped: ({ text }) => ({ model: { text } }),
    UrlTyped: ({ url }) => ({ model: { url } }),
    SharePressed: (_, { model }) => ({
      model: { outcome: null, failure: null },
      command: share({ text: model.text, url: model.url }),
    }),
    Finished: ({ outcome }) => ({ model: { outcome } }),
    Failed: ({ reason }) => ({ model: { failure: reason } }),
  },
});
