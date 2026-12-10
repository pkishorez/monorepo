import { Effect, Layer, type Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { type Computer, Transports } from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import { BookmarksPlugin } from '../../../plugin.ts';
import { bookmarksServer } from '../../../server.ts';
import { fakeMeta } from '../../../tests/meta.ts';
import { Bookmarks } from '../index.ts';

const COMPUTERS: ReadonlyArray<Computer> = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
  { id: 'nas', name: 'Basement NAS', online: false },
];

const opened = Effect.gen(function* () {
  const ada = yield* ServerPlugin.test(
    BookmarksPlugin,
    bookmarksServer(fakeMeta()),
    {
      computer: 'ada',
    },
  );
  const app = yield* Runtime.scoped(Bookmarks, {
    layer: Transports.fake({
      computers: COMPUTERS,
      protocol: (computer) =>
        computer === 'ada'
          ? ada.protocol
          : Layer.effectContext(Effect.die(computer)),
    }),
  });
  return { app, ada };
});

type App = Effect.Success<typeof opened>['app'];

const seen = (app: App) => app.snapshot.root;

const until = (app: App, holds: (now: ReturnType<typeof seen>) => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 200; tries++) {
      if (holds(seen(app))) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error('it never held');
  });

const onAda = (app: App) => seen(app).data?.everywhere?.value['ada'] ?? [];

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
        app.root.send({ _tag: 'Opened', id: saved.id });
        yield* until(app, () => onAda(app)[0]?.read === true);
        app.root.send({ _tag: 'ReadSet', id: saved.id, read: false });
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
        app.root.send({ _tag: 'TagsOpened', id: saved.id });
        yield* until(app, () => seen(app).model.tagsDraft === 'old');
        app.root.send({
          _tag: 'TagsDrafted',
          text: 'Recipes, old,  , recipes',
        });
        app.root.send({ _tag: 'TagsSaved' });
        yield* until(app, () =>
          onAda(app).some(
            (bookmark) =>
              bookmark.id === saved.id &&
              bookmark.tags.join() === 'recipes,old',
          ),
        );
        expect(seen(app).model.tagging).toBeNull();
        app.root.send({ _tag: 'TagPicked', tag: 'recipes' });
        yield* until(app, () => seen(app).model.tag === 'recipes');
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
        app.root.send({ _tag: 'Removed', id: saved.id });
        yield* until(app, () => onAda(app).length === 0);
      }),
    ));

  it('refuses to save while the Computer shown is away', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* opened;
        app.root.send({ _tag: 'Picked', place: 'nas' });
        app.root.send({ _tag: 'Drafted', url: 'https://example.com' });
        app.root.send({ _tag: 'SaveAsked' });
        yield* until(app, () => seen(app).model.picked === 'nas');
        expect(seen(app).model.saving).toBe(false);
        expect(seen(app).model.draft).toBe('https://example.com');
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
        app.root.send({ _tag: 'SentToVideo', id: saved.id });
        yield* until(app, () =>
          (seen(app).model.problem ?? '').includes('Video app'),
        );
      }),
    ));
});
