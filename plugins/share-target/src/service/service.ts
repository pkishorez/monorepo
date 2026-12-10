import {
  hasNativeVersion,
  platform as here,
  plugin as pluginFor,
  unavailable,
  type Platform,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Queue, Stream } from 'effect';
import {
  PLUGIN_NAME,
  type Received,
  type ShareTargetPlugin,
} from '../plugin/index.ts';
import type { SharedLink, ShareTargetSupport } from './support.ts';

const LINK = /\bhttps?:\/\/[^\s<>"']+/i;

/** The first web link in shared text, without the punctuation that ends a sentence. */
export const linkIn = (text: string): string | null => {
  const found = LINK.exec(text)?.[0].replace(/[.,;:!?)\]]+$/, '');
  if (found === undefined) return null;
  try {
    return new URL(found).toString();
  } catch {
    return null;
  }
};

const toLink = ({ id, text, at }: Received): SharedLink | null => {
  const url = linkIn(text);
  return url === null ? null : { id, url, at };
};

export interface Here {
  readonly on: Platform;
  readonly native: boolean;
}

export const supportOf = (
  plugin: ShareTargetPlugin,
  { on, native }: Here,
): ShareTargetSupport => {
  if (!native || (on.shell !== 'ios' && on.shell !== 'android'))
    return unavailable(
      on.shell === 'web'
        ? 'Browser'
        : on.shell === 'desktop'
          ? 'DesktopApp'
          : 'AppLacksPlugin',
      on,
    );
  const taken = (id: string) =>
    Effect.tryPromise(() => plugin.taken({ id })).pipe(Effect.ignore);
  const linked = (share: Received) => {
    const link = toLink(share);
    return link === null
      ? Effect.as(taken(share.id), [] as ReadonlyArray<SharedLink>)
      : Effect.succeed([link]);
  };
  return {
    _tag: 'Receives',
    via: on.shell === 'ios' ? 'ShareExtension' : 'SendIntent',
    waiting: Effect.tryPromise(() => plugin.waiting()).pipe(
      Effect.flatMap(({ shares }) => Effect.forEach(shares, linked)),
      Effect.map((links) => links.flat()),
      Effect.orElseSucceed(() => []),
    ),
    taken,
    received: Stream.callback<Received>((queue) =>
      Effect.acquireRelease(
        Effect.promise(() =>
          plugin.addListener('received', (share) => {
            Queue.offerUnsafe(queue, share);
          }),
        ),
        (handle) => Effect.promise(() => handle.remove()),
      ),
    ).pipe(Stream.mapEffect(linked), Stream.flatMap(Stream.fromIterable)),
  };
};

const plugin = (): ShareTargetPlugin =>
  pluginFor<ShareTargetPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then((page) => new page.ShareTargetWeb()),
  });

/** Links other apps share to this one, through the system's share sheet. */
export class ShareTarget extends Context.Service<
  ShareTarget,
  {
    /** `Receives` in the iOS and Android apps, with the links; `Unavailable` and why elsewhere. */
    readonly support: Effect.Effect<ShareTargetSupport>;
  }
>()('@kestack/plugin-share-target/ShareTarget') {
  static readonly layer: Layer.Layer<ShareTarget> = Layer.sync(
    ShareTarget,
    () => ({
      support: Effect.sync(() =>
        supportOf(plugin(), {
          on: here(),
          native: hasNativeVersion(PLUGIN_NAME),
        }),
      ),
    }),
  );
}
