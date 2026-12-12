import { Effect, Layer, Option, Stream, SubscriptionRef } from 'effect';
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
      takeLink: () => refused('Connect runs in a browser here'),
      shared: Stream.make([]),
      hand: () => Effect.void,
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
    const allDownloads = yield* SubscriptionRef.make<ReadonlyArray<Download>>(
      [],
    );
    const handed = yield* SubscriptionRef.make<
      ReadonlyArray<{ readonly link: SharedLink; readonly at: AppAt }>
    >([]);
    const waiting = yield* SubscriptionRef.make<ReadonlyArray<SharedLink>>([]);

    if (offers.download) {
      const seen = new Set<string>();
      yield* Effect.forkScoped(
        Stream.runForEach(downloads.changes, (changed) =>
          Effect.andThen(
            Effect.sync(() => void seen.add(changed.id)),
            SubscriptionRef.update(allDownloads, (now) => [
              ...now.filter(({ id }) => id !== changed.id),
              changed,
            ]),
          ),
        ),
      );
      yield* Effect.forkScoped(
        Effect.flatMap(downloads.list, (fresh) =>
          SubscriptionRef.update(allDownloads, (now) => [
            ...fresh.filter(({ id }) => !seen.has(id)),
            ...now,
          ]),
        ).pipe(Effect.ignore),
      );
      if (typeof document !== 'undefined') {
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const onVisible = () => {
              if (document.visibilityState !== 'visible') return;
              Effect.runFork(
                Effect.flatMap(downloads.list, (fresh) =>
                  SubscriptionRef.set(allDownloads, fresh),
                ).pipe(Effect.ignore),
              );
            };
            document.addEventListener('visibilitychange', onVisible);
            return onVisible;
          }),
          (onVisible) =>
            Effect.sync(() =>
              document.removeEventListener('visibilitychange', onVisible),
            ),
        );
      }
    }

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

    if (shareSupport._tag === 'Receives') {
      const arrived = (links: ReadonlyArray<SharedLink>) =>
        SubscriptionRef.update(waiting, (now) => [
          ...now,
          ...links.filter((link) => now.every(({ id }) => id !== link.id)),
        ]);
      yield* Effect.forkScoped(
        Effect.all(
          [
            Stream.runForEach(shareSupport.received, (link) => arrived([link])),
            Effect.flatMap(shareSupport.waiting, arrived),
          ],
          { concurrency: 'unbounded', discard: true },
        ),
      );
    }

    const removing = (unwanted: (id: string) => boolean) =>
      offers.download
        ? Effect.flatMap(downloads.list, (all) =>
            Effect.forEach(
              all.filter(({ id }) => unwanted(id)),
              ({ id }) =>
                Effect.andThen(
                  downloads.remove(id),
                  SubscriptionRef.update(allDownloads, (now) =>
                    now.filter((each) => each.id !== id),
                  ),
                ),
              { discard: true },
            ),
          )
        : Effect.void;

    const idOf = (at: AppAt, inner: string) => `${prefixOf(at)}${inner}`;

    return Phone.of({
      offers: Effect.succeed(offers),
      state: (at) =>
        Stream.zipLatestAll(
          SubscriptionRef.changes(allDownloads).pipe(
            Stream.map((all) =>
              all.flatMap((download) => {
                const mine = own(at, download);
                return mine === null ? [] : [mine];
              }),
            ),
          ),
          SubscriptionRef.changes(handed).pipe(
            Stream.map((now) =>
              now
                .filter(
                  (each) =>
                    each.at.plugin === at.plugin &&
                    each.at.account === at.account,
                )
                .map(({ link }) => link),
            ),
          ),
        ).pipe(
          Stream.map(([list, links]) => ({ offers, downloads: list, links })),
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
      removeDownload: (at, inner) => {
        const id = idOf(at, inner);
        return Effect.andThen(
          downloads.remove(id),
          SubscriptionRef.update(allDownloads, (now) =>
            now.filter((each) => each.id !== id),
          ),
        );
      },
      takeLink: (at, id) =>
        Effect.gen(function* () {
          const now = yield* SubscriptionRef.get(handed);
          const mine = now.some(
            (each) =>
              each.link.id === id &&
              each.at.plugin === at.plugin &&
              each.at.account === at.account,
          );
          if (!mine)
            return yield* refused('This link was not given to this app');
          yield* SubscriptionRef.set(
            handed,
            now.filter((each) => each.link.id !== id),
          );
          if (shareSupport._tag === 'Receives') yield* shareSupport.taken(id);
        }),
      shared: SubscriptionRef.changes(waiting),
      hand: (link, at) =>
        Effect.gen(function* () {
          const found = (yield* SubscriptionRef.get(waiting)).find(
            ({ id }) => id === link,
          );
          if (found === undefined) return;
          yield* SubscriptionRef.update(waiting, (now) =>
            now.filter(({ id }) => id !== link),
          );
          yield* SubscriptionRef.update(handed, (now) => [
            ...now,
            { link: found, at },
          ]);
        }),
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
