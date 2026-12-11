import { Effect, Layer, Option, Stream, SubscriptionRef } from 'effect';
import {
  FILE_LINK_PREFIX,
  pageOrigin,
} from '@kestack/connect-protocol/forward';
import {
  noPhone,
  type PhoneAnswer,
  type PhoneDownload,
  type PhoneOffers,
  type SharedLink,
  type Touch,
} from '@kestack/connect-protocol/frame';
import {
  BackgroundDownload,
  type Download,
} from '@kestack/plugin-background-download';
import { Haptics } from '@kestack/plugin-haptics';
import { Notifications } from '@kestack/plugin-notifications';
import { ShareTarget } from '@kestack/plugin-share-target';
import { platform } from '@kestack/web-platform/plugins';
import { type AppAt, Phone } from '../contract/index.ts';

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

const refused = (why: string): PhoneAnswer => ({ _tag: 'Refused', why });

const done: PhoneAnswer = { _tag: 'Done' };

const hidden = () =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden';

const fromOwnDoor = (url: string, plugin: string) => {
  const origin =
    typeof location === 'undefined'
      ? null
      : pageOrigin(location.origin, plugin);
  return origin === null || url.startsWith(`${origin}${FILE_LINK_PREFIX}`);
};

const quiet = Phone.of({
  offers: Effect.succeed(noPhone),
  answer: (_, ask) =>
    Effect.succeed(
      ask._tag === 'Hello'
        ? { _tag: 'Phone', offers: noPhone }
        : refused('Connect runs in a browser here'),
    ),
  news: () => Stream.empty,
  feel: () => Effect.void,
  shared: Stream.make([]),
  hand: () => Effect.void,
  keepAccounts: () => Effect.void,
  keepComputers: () => Effect.void,
  tapped: Stream.empty,
});

const inApp = () => {
  const { shell } = platform();
  return shell === 'ios' || shell === 'android';
};

const phoneLayer = Layer.effect(
  Phone,
  Effect.gen(function* () {
    const downloads = yield* BackgroundDownload;
    const haptics = yield* Haptics;
    const notifications = yield* Notifications;
    const target = yield* ShareTarget;
    const feelSupport = yield* haptics.support;
    const shareSupport = yield* target.support;
    const downloadSupport = yield* downloads.support;
    const notifySupport = yield* notifications.support;
    const offers: PhoneOffers = {
      feel: feelSupport._tag === 'Feedback',
      notify: notifySupport._tag !== 'Unavailable',
      download: downloadSupport._tag === 'Background',
      links: shareSupport._tag === 'Receives',
    };
    const handed = yield* SubscriptionRef.make<
      ReadonlyArray<{ readonly link: SharedLink; readonly at: AppAt }>
    >([]);
    const waiting = yield* SubscriptionRef.make<ReadonlyArray<SharedLink>>([]);

    const feel = (touch: Touch): Effect.Effect<void> => {
      if (!offers.feel || feelSupport._tag !== 'Feedback') return Effect.void;
      switch (touch) {
        case 'tick':
          return feelSupport.selection;
        case 'tap':
          return feelSupport.impact('light');
        case 'snap':
          return feelSupport.impact('medium');
        case 'success':
          return feelSupport.notification('success');
        case 'warning':
          return feelSupport.notification('warning');
        case 'failure':
          return feelSupport.notification('error');
      }
    };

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

    const listed = (at: AppAt) =>
      Effect.map(downloads.list, (all) =>
        all.flatMap((download) => {
          const mine = own(at, download);
          return mine === null ? [] : [mine];
        }),
      );

    const removing = (unwanted: (id: string) => boolean) =>
      offers.download
        ? Effect.flatMap(downloads.list, (all) =>
            Effect.forEach(
              all.filter(({ id }) => unwanted(id)),
              ({ id }) => downloads.remove(id),
              { discard: true },
            ),
          )
        : Effect.void;

    const answer = (
      at: AppAt,
      ask: Parameters<Phone['Service']['answer']>[1],
    ): Effect.Effect<PhoneAnswer> => {
      const id = (inner: string) => `${prefixOf(at)}${inner}`;
      switch (ask._tag) {
        case 'Hello':
          return Effect.succeed({ _tag: 'Phone', offers });
        case 'Feel':
          return Effect.as(feel(ask.touch), done);
        case 'Notify':
          return Effect.as(notify(ask.title, ask.body, at.plugin), done);
        case 'Download':
          if (!offers.download)
            return Effect.succeed(refused('This phone keeps no downloads'));
          if (!fromOwnDoor(ask.url, at.plugin))
            return Effect.succeed(refused('Only a link from this app’s door'));
          return Effect.gen(function* () {
            yield* Effect.forkDetach(askToNotify);
            const known = yield* downloads.get(id(ask.id));
            if (
              Option.isSome(known) &&
              known.value.state !== 'failed' &&
              known.value.state !== 'cancelled'
            )
              return done;
            if (Option.isSome(known)) yield* downloads.remove(id(ask.id));
            return yield* downloads
              .start({
                id: id(ask.id),
                url: ask.url,
                title: ask.title,
                whenDone: {
                  title: 'Ready offline',
                  body: ask.title,
                  data: at.plugin,
                },
              })
              .pipe(
                Effect.as(done),
                Effect.catch((error) => Effect.succeed(refused(error.message))),
              );
          });
        case 'Downloads':
          return Effect.map(listed(at), (list) => ({
            _tag: 'Downloads' as const,
            downloads: list,
          }));
        case 'Read':
          return downloads.read(id(ask.id), ask.offset, ask.length).pipe(
            Effect.map(({ bytes, eof }): PhoneAnswer => ({
              _tag: 'Piece',
              bytes,
              eof,
            })),
            Effect.catch((error) => Effect.succeed(refused(error.message))),
          );
        case 'Remove':
          return Effect.as(downloads.remove(id(ask.id)), done);
        case 'Links':
          return Effect.map(SubscriptionRef.get(handed), (now) => ({
            _tag: 'Links' as const,
            links: now
              .filter(
                (each) =>
                  each.at.plugin === at.plugin &&
                  each.at.account === at.account,
              )
              .map(({ link }) => link),
          }));
        case 'LinkTaken':
          return Effect.gen(function* () {
            const now = yield* SubscriptionRef.get(handed);
            const mine = now.some(
              (each) =>
                each.link.id === ask.id &&
                each.at.plugin === at.plugin &&
                each.at.account === at.account,
            );
            if (!mine) return refused('This link was not given to this app');
            yield* SubscriptionRef.set(
              handed,
              now.filter((each) => each.link.id !== ask.id),
            );
            if (shareSupport._tag === 'Receives')
              yield* shareSupport.taken(ask.id);
            return done;
          });
      }
    };

    return Phone.of({
      offers: Effect.succeed(offers),
      answer,
      news: (at) =>
        Stream.merge(
          offers.download
            ? downloads.changes.pipe(
                Stream.flatMap((download) => {
                  const mine = own(at, download);
                  return mine === null ? Stream.empty : Stream.make(mine);
                }),
                Stream.map((download) => ({
                  _tag: 'DownloadChanged' as const,
                  download,
                })),
              )
            : Stream.empty,
          SubscriptionRef.changes(handed).pipe(
            Stream.flatMap((now) =>
              Stream.fromIterable(
                now.filter(
                  (each) =>
                    each.at.plugin === at.plugin &&
                    each.at.account === at.account,
                ),
              ),
            ),
            Stream.map(({ link }) => ({
              _tag: 'LinkShared' as const,
              link,
            })),
          ),
        ),
      feel,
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
    });
  }),
);

export const phoneLayerReal: Layer.Layer<Phone> = Layer.unwrap(
  Effect.sync(() =>
    inApp()
      ? phoneLayer.pipe(
          Layer.provide(
            Layer.mergeAll(
              BackgroundDownload.layer,
              Haptics.layer,
              Notifications.layer,
              ShareTarget.layer,
            ),
          ),
        )
      : Layer.succeed(Phone, quiet),
  ),
);
