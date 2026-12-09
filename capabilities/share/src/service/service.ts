import {
  hasNativeVersion,
  platform as here,
  plugin as pluginFor,
  type Platform,
} from '@kestack/web-platform/capabilities';
import { Context, Effect, Layer } from 'effect';
import { PLUGIN_NAME, cancelled, type SharePlugin } from '../plugin/index.ts';
import { ShareError } from './error.ts';
import type { Content, ShareSupport } from './support.ts';

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const failure = (error: unknown) =>
  new ShareError({
    reason: cancelled(error) ? 'Cancelled' : 'Failed',
    message: messageOf(error),
  });

const VIA = {
  ios: 'iOS',
  android: 'Android',
  desktop: 'macOS',
  web: 'WebShare',
} as const;

/** The words a paste gets: the link when there is one, else the title and the words. */
export const pasted = ({ title, text, url }: Content): string =>
  url ?? [title, text].filter((each) => each !== undefined).join('\n');

/** Where the page is and what runs there, as the service reads them. */
export interface Here {
  readonly on: Platform;
  readonly native: boolean;
  readonly webShare: boolean;
  readonly copy: (text: string) => Promise<void>;
}

/** The support union for `here`, over `plugin`. */
export const supportOf = (
  plugin: SharePlugin,
  { on, native, webShare, copy }: Here,
): ShareSupport =>
  native || (webShare && on.shell === 'web')
    ? {
        _tag: 'ShareSheet',
        via: native ? VIA[on.shell] : 'WebShare',
        share: (content) =>
          Effect.tryPromise({
            try: () => plugin.share(content),
            catch: failure,
          }).pipe(Effect.asVoid),
      }
    : {
        _tag: 'CopyOnly',
        copy: (content) =>
          Effect.tryPromise({
            try: () => copy(pasted(content)),
            catch: failure,
          }),
      };

const plugin = (): SharePlugin =>
  pluginFor<SharePlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then((page) => new page.ShareWeb()),
  });

/** Sharing what the person is looking at with another app, or copying it where there is no share sheet. */
export class Share extends Context.Service<
  Share,
  {
    /** What sharing can do here: a `ShareSheet`, or `CopyOnly`. */
    readonly support: Effect.Effect<ShareSupport>;
  }
>()('@kestack/capability-share/Share') {
  static readonly layer: Layer.Layer<Share> = Layer.sync(Share, () => ({
    support: Effect.sync(() =>
      supportOf(plugin(), {
        on: here(),
        native: hasNativeVersion(PLUGIN_NAME),
        webShare:
          typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function',
        copy: (text) => navigator.clipboard.writeText(text),
      }),
    ),
  }));
}
