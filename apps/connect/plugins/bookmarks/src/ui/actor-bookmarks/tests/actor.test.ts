import { Effect, Layer, type Scope, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { type Computer, Plugin, Transports } from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { BookmarksPlugin } from '../../../plugin.ts';
import { bookmarksServer } from '../../../server.ts';
import { fakeMeta } from '../../../tests/meta.ts';
import page from '../../index.tsx';
import { type Bookmarks, BookmarksReplica } from '../index.ts';

const ada = (online: boolean): ReadonlyArray<Computer> => [
  { id: 'ada', name: 'Ada-MacBook', online },
];

type Answer = 'answers' | 'waits' | 'fails';

const openedWith = (options: {
  readonly answer?: () => Answer;
  readonly store?: ReturnType<typeof MemoryStore.make>;
  readonly offline?: boolean;
}) =>
  Effect.gen(function* () {
    const server = yield* ServerPlugin.test(
      BookmarksPlugin,
      bookmarksServer(fakeMeta()),
      { computer: 'ada' },
    );
    const computers = yield* SubscriptionRef.make(ada(true));
    const protocol = (computer: string) => {
      if (computer !== 'ada') return Layer.effectContext(Effect.die(computer));
      const answer = options.answer?.() ?? 'answers';
      return answer === 'answers'
        ? server.protocol
        : answer === 'waits'
          ? Layer.effectContext(Effect.never)
          : (Layer.effectContext(
              Effect.fail('ada stopped answering'),
            ) as never);
    };
    const app = yield* Runtime.scoped(page.Page.actor, {
      layer: Plugin.layer({
        replicas: [BookmarksReplica],
        transport: options.offline
          ? Transports.fake({ session: Stream.never, protocol })
          : Transports.fake({ computers, protocol }),
        ...(options.store === undefined ? {} : { store: options.store }),
      }),
    });
    return {
      app,
      ada: server,
      goesAway: SubscriptionRef.set(computers, ada(false)),
    };
  });

const opened = openedWith({});

type App = Effect.Success<typeof opened>['app'];

const seen = (app: App) => {
  const { root } = app;
  return root._tag === 'Shown'
    ? (
        root.children as unknown as {
          readonly app: LiveInstance<typeof Bookmarks>;
        }
      ).app
    : null;
};

const until = (
  app: App,
  holds: (now: LiveInstance<typeof Bookmarks>) => boolean,
) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 200; tries++) {
      const now = seen(app);
      if (now !== null && holds(now)) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error('it never held');
  });

const onAda = (app: App) => {
  const result = seen(app)?.data?.bookmarks?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const ready = (app: App) =>
  until(
    app,
    (now) =>
      now.props?.computer.reachable &&
      now.data?.bookmarks?.value._tag === 'Success',
  );

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('Bookmarks', () => {
  it('marks a link read when it is opened, and unread again', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* opened;
        const saved = yield* ada.client.save_bookmark({
          url: 'https://example.com/post',
        });
        yield* until(app, () => onAda(app).length === 1);
        seen(app)?.send({ _tag: 'Opened', id: saved.id });
        yield* until(app, () => onAda(app)[0]?.read === true);
        seen(app)?.send({ _tag: 'ReadSet', id: saved.id, read: false });
        yield* until(app, () => onAda(app)[0]?.read === false);
      }),
    ));

  it('edits tags, and filters by one', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* opened;
        const saved = yield* ada.client.save_bookmark({
          url: 'https://example.com/post',
          tags: ['old'],
        });
        yield* ada.client.save_bookmark({ url: 'https://example.org/other' });
        yield* until(app, () => onAda(app).length === 2);
        seen(app)?.send({ _tag: 'TagsOpened', id: saved.id });
        yield* until(app, () => seen(app)?.model.tagsDraft === 'old');
        seen(app)?.send({
          _tag: 'TagsDrafted',
          text: 'Recipes, old,  , recipes',
        });
        seen(app)?.send({ _tag: 'TagsSaved' });
        yield* until(app, () =>
          onAda(app).some(
            (bookmark) =>
              bookmark.id === saved.id &&
              bookmark.tags.join() === 'recipes,old',
          ),
        );
        expect(seen(app)?.model.tagging).toBeNull();
        seen(app)?.send({ _tag: 'TagPicked', tag: 'recipes' });
        yield* until(app, () => seen(app)?.model.tag === 'recipes');
      }),
    ));

  it('removes a link', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* opened;
        const saved = yield* ada.client.save_bookmark({
          url: 'https://example.com/post',
        });
        yield* until(app, () => onAda(app).length === 1);
        seen(app)?.send({ _tag: 'Removed', id: saved.id });
        yield* until(app, () => onAda(app).length === 0);
      }),
    ));

  it('refuses to save while the Computer shown is away', () =>
    live(
      Effect.gen(function* () {
        const { app, goesAway } = yield* opened;
        yield* ready(app);
        yield* goesAway;
        yield* until(app, (now) => now.props?.computer.reachable === false);
        seen(app)?.send({ _tag: 'Drafted', url: 'https://example.com' });
        seen(app)?.send({ _tag: 'SaveAsked' });
        expect(seen(app)?.model.draft).toBe('https://example.com');
        expect(onAda(app)).toEqual([]);
      }),
    ));

  it('shows a saved link at once, before its Computer answers', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* openedWith({ answer: () => answer });
        yield* ready(app);
        answer = 'waits';
        seen(app)?.send({ _tag: 'Drafted', url: 'example.com/post' });
        seen(app)?.send({ _tag: 'SaveAsked' });
        yield* until(app, () =>
          onAda(app).some(
            (bookmark) =>
              bookmark.url === 'example.com/post' &&
              bookmark.site === 'example.com' &&
              bookmark._meta === undefined,
          ),
        );
      }),
    ));

  it('sets a link apart, and a change on its link, to try again when its Computer fails', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app, ada } = yield* openedWith({ answer: () => answer });
        const saved = yield* ada.client.save_bookmark({
          url: 'https://example.com/post',
        });
        yield* until(app, () => onAda(app).length === 1);
        answer = 'fails';
        seen(app)?.send({ _tag: 'Drafted', url: 'example.org/other' });
        seen(app)?.send({ _tag: 'SaveAsked' });
        seen(app)?.send({ _tag: 'ReadSet', id: saved.id, read: true });
        yield* until(
          app,
          (now) =>
            now.model.unsaved.length === 2 &&
            onAda(app).length === 1 &&
            onAda(app)[0]?.read === false,
        );
      }),
    ));

  it('shows the links it kept when opened again offline', () =>
    live(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { app, ada } = yield* openedWith({ store });
            yield* ada.client.save_bookmark({
              url: 'https://example.com/post',
            });
            yield* until(
              app,
              () => onAda(app)[0]?.title === 'A post worth reading',
            );
          }),
        );
        const { app } = yield* openedWith({ store, offline: true });
        yield* until(
          app,
          (now) =>
            !now.props?.computer.reachable &&
            onAda(app)[0]?.title === 'A post worth reading',
        );
      }),
    ));

  it('says so when the Video app cannot be reached from this page', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* opened;
        const saved = yield* ada.client.save_bookmark({
          url: 'https://youtu.be/dQw4w9WgXcQ',
        });
        yield* until(app, () => onAda(app).length === 1);
        seen(app)?.send({ _tag: 'SentToVideo', id: saved.id });
        yield* until(app, (now) => now.model.noVideo === saved.id);
      }),
    ));
});
