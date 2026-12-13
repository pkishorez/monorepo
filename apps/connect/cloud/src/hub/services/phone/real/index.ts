import { Effect, Layer, Option, PubSub, Stream } from 'effect';
import {
  FILE_LINK_PREFIX,
  pageOrigin,
} from '@kestack/connect-protocol/forward';
import {
  HostRefused,
  noPhone,
  type PhoneDownload,
  type PhoneOffers,
  type SharedLink,
} from '@kestack/connect-protocol/frame';
import {
  BackgroundDownload,
  type Download,
} from '@kestack/plugin-background-download';
import { Haptics } from '@kestack/plugin-haptics';
import { LiveStatus } from '@kestack/plugin-live-status';
import { Notifications } from '@kestack/plugin-notifications';
import { ShareTarget } from '@kestack/plugin-share-target';
import { platform } from '@kestack/web-platform/plugins';
import { type AppAt, Phone } from '../contract/index.ts';
import { Place } from '../../place/contract/index.ts';
import { feelOver } from './feel.ts';

const prefixOf = ({ plugin, account }: AppAt) => `${plugin}/${account}/`;

const own = (at: AppAt, download: Download): PhoneDownload | null =>
  download.id.startsWith(prefixOf(at))
    ? {
        id: download.id.slice(prefixOf(at).length),
        state: download.state,
        received: download.received,
        total: download.total,
        error: download.error,
      }
    : null;

const refused = (why: string) => Effect.fail(new HostRefused({ why }));

type Heard<A> =
  | { readonly _tag: 'Listed'; readonly all: ReadonlyArray<A> }
  | { readonly _tag: 'Changed'; readonly one: A };

const folded = <A extends { readonly id: string }>(
  now: ReadonlyArray<A>,
  heard: Heard<A>,
): ReadonlyArray<A> =>
  heard._tag === 'Listed'
    ? heard.all
    : [...now.filter(({ id }) => id !== heard.one.id), heard.one];

const hidden = () =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden';

const fromOwnDoor = (connect: string, url: string, plugin: string) => {
  const origin = connect === '' ? null : pageOrigin(connect, plugin);
  return origin === null || url.startsWith(`${origin}${FILE_LINK_PREFIX}`);
};

const browserLayer = Layer.effect(
  Phone,
  Effect.gen(function* () {
    const feel = feelOver(yield* (yield* Haptics).support);
    const offers: PhoneOffers = { ...noPhone, feel: feel !== null };
    return Phone.of({
      offers: Effect.succeed(offers),
      state: () => Stream.make({ offers, downloads: [], links: [] }),
      feel: feel ?? (() => Effect.void),
      notify: () => Effect.void,
      download: () => refused('Connect runs in a browser here'),
      readDownload: () => refused('Connect runs in a browser here'),
      removeDownload: () => Effect.void,
      shared: Stream.make([]),
      taken: () => Effect.void,
      keepAccounts: () => Effect.void,
      keepComputers: () => Effect.void,
      tapped: Stream.empty,
      shown: Effect.void,
    });
  }),
);

const inApp = () => {
  const { shell } = platform();
  return shell === 'ios' || shell === 'android';
};

const phoneLayer = Layer.effect(
  Phone,
  Effect.gen(function* () {
    const downloads = yield* BackgroundDownload;
    const haptics = yield* Haptics;
    yield* LiveStatus;
    const notifications = yield* Notifications;
    const target = yield* ShareTarget;
    const { connect, phone } = yield* Place;
    const [hapticsSupport, shareSupport, downloadSupport, notifySupport] =
      yield* Effect.all(
        [
          haptics.support,
          target.support,
          downloads.support,
          notifications.support,
        ],
        { concurrency: 'unbounded' },
      );
    const feel = feelOver(hapticsSupport);
    const offers: PhoneOffers = {
      feel: feel !== null,
      notify: notifySupport._tag !== 'Unavailable',
      download: downloadSupport._tag === 'Background',
      links: shareSupport._tag === 'Receives',
    };
    const relist = yield* PubSub.unbounded<void>();

    if (offers.download && typeof document !== 'undefined')
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const onVisible = () => {
            if (document.visibilityState === 'visible')
              PubSub.publishUnsafe(relist, undefined);
          };
          document.addEventListener('visibilitychange', onVisible);
          return onVisible;
        }),
        (onVisible) =>
          Effect.sync(() =>
            document.removeEventListener('visibilitychange', onVisible),
          ),
      );

    const listed = Effect.orElseSucceed(
      downloads.list,
      (): ReadonlyArray<Download> => [],
    );

    const nativeDownloads: Stream.Stream<ReadonlyArray<Download>> =
      offers.download
        ? Stream.merge(
            Stream.concat(
              Stream.make(undefined),
              Stream.fromPubSub(relist),
            ).pipe(
              Stream.mapEffect(() => listed),
              Stream.map((all): Heard<Download> => ({ _tag: 'Listed', all })),
            ),
            downloads.changes.pipe(
              Stream.map((one): Heard<Download> => ({ _tag: 'Changed', one })),
            ),
          ).pipe(
            Stream.scan<ReadonlyArray<Download>, Heard<Download>>(
              () => [],
              folded,
            ),
          )
        : Stream.make([]);

    const notify = (title: string, body: string, data: string) =>
      Effect.gen(function* () {
        if (!offers.notify || !hidden()) return;
        const now = yield* notifications.support;
        if (now._tag === 'Ready' || now._tag === 'ShowOnly')
          yield* Effect.ignore(now.show({ title, body, data }));
      });

    const askToNotify = Effect.gen(function* () {
      const now = yield* notifications.support;
      if (now._tag === 'NeedsPermission') yield* Effect.ignore(now.request);
    });

    const sharedLinks: Stream.Stream<ReadonlyArray<SharedLink>> =
      shareSupport._tag === 'Receives'
        ? Stream.merge(
            Stream.concat(
              Stream.make(undefined),
              Stream.fromPubSub(relist),
            ).pipe(
              Stream.mapEffect(() =>
                Effect.orElseSucceed(
                  shareSupport.waiting,
                  (): ReadonlyArray<SharedLink> => [],
                ),
              ),
              Stream.map((all): Heard<SharedLink> => ({ _tag: 'Listed', all })),
            ),
            shareSupport.received.pipe(
              Stream.map((one): Heard<SharedLink> => ({
                _tag: 'Changed',
                one,
              })),
            ),
          ).pipe(
            Stream.scan<ReadonlyArray<SharedLink>, Heard<SharedLink>>(
              () => [],
              folded,
            ),
          )
        : Stream.make([]);

    const removing = (unwanted: (id: string) => boolean) =>
      offers.download
        ? Effect.flatMap(listed, (all) =>
            Effect.forEach(
              all.filter(({ id }) => unwanted(id)),
              ({ id }) => downloads.remove(id),
              { discard: true },
            ),
          ).pipe(Effect.andThen(PubSub.publish(relist, undefined)))
        : Effect.void;

    const idOf = (at: AppAt, inner: string) => `${prefixOf(at)}${inner}`;

    return Phone.of({
      offers: Effect.succeed(offers),
      state: (at) =>
        nativeDownloads.pipe(
          Stream.map((all) => ({
            offers,
            downloads: all.flatMap((download) => {
              const mine = own(at, download);
              return mine === null ? [] : [mine];
            }),
          })),
        ),
      feel: feel ?? (() => Effect.void),
      notify: (at, { title, body }) => notify(title, body, at.plugin),
      download: (at, input) => {
        if (!offers.download) return refused('This phone keeps no downloads');
        if (!fromOwnDoor(connect, input.url, at.plugin))
          return refused('Only a link from this app’s door');
        const id = idOf(at, input.id);
        return Effect.gen(function* () {
          yield* Effect.forkDetach(askToNotify);
          const known = yield* downloads.get(id);
          if (
            Option.isSome(known) &&
            known.value.state !== 'failed' &&
            known.value.state !== 'cancelled'
          )
            return;
          if (Option.isSome(known)) yield* downloads.remove(id);
          yield* downloads
            .start({
              id,
              url: input.url,
              title: input.title,
              liveStatus: { group: 'downloads' },
              whenDone: {
                title: 'Ready offline',
                body: input.title,
                data: at.plugin,
              },
            })
            .pipe(
              Effect.mapError(
                (error) => new HostRefused({ why: error.message }),
              ),
            );
        });
      },
      readDownload: (at, input) =>
        downloads
          .read(idOf(at, input.id), input.offset, input.length)
          .pipe(
            Effect.mapError((error) => new HostRefused({ why: error.message })),
          ),
      removeDownload: (at, inner) =>
        Effect.andThen(
          downloads.remove(idOf(at, inner)),
          PubSub.publish(relist, undefined),
        ),
      shared: sharedLinks,
      taken: (link) =>
        shareSupport._tag === 'Receives'
          ? Effect.andThen(
              shareSupport.taken(link),
              PubSub.publish(relist, undefined),
            )
          : Effect.void,
      keepAccounts: (keep) =>
        removing((id) => !keep.includes(id.split('/')[1] ?? '')),
      keepComputers: (at, keep) =>
        removing(
          (id) =>
            id.startsWith(prefixOf(at)) &&
            !keep.includes(id.slice(prefixOf(at).length).split('/')[0] ?? ''),
        ),
      tapped:
        notifySupport._tag === 'Ready'
          ? notifySupport.tapped
          : Stream.unwrap(
              Effect.map(notifications.support, (now) =>
                now._tag === 'Ready' ? now.tapped : Stream.empty,
              ),
            ),
      shown: phone === null ? Effect.void : phone.shown,
    });
  }),
);

export const phoneLayerReal: Layer.Layer<Phone, never, Place> = Layer.unwrap(
  Effect.sync(() =>
    inApp()
      ? phoneLayer.pipe(
          Layer.provide(
            Layer.mergeAll(
              BackgroundDownload.layer,
              Haptics.layer,
              LiveStatus.layer,
              Notifications.layer,
              ShareTarget.layer,
            ),
          ),
        )
      : browserLayer.pipe(Layer.provide(Haptics.layer)),
  ),
);
