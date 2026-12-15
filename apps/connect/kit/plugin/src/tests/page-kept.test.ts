import type { Layer } from 'effect';
import {
  Deferred,
  Effect,
  type Scope,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import type { LiveInstance } from '@kestack/kabuki/types';
import { Plugin as Server } from '../server.ts';
import {
  type Computer,
  Plugin,
  Replica,
  ReplicaMemory,
  type Session,
  Transports,
} from '../ui.ts';
import { BooksPlugin } from './books.ts';
import { Books, BooksOn } from './books-page.ts';

const Draft = Actor.define('Draft', {
  requires: Replica.requires(BooksOn),
  props: Plugin.One,
  model: { text: Schema.String },
  data: { books: BooksOn.data },
  message: { Typed: { text: Schema.String } },
}).build({
  init: () => ({ model: { text: '' } }),
  on: { Typed: ({ text }) => ({ model: { text } }) },
  data: {
    books: BooksOn.read(({ props }) => ({ computer: props.computer.id })),
  },
});

const page = Plugin.ui(
  BooksPlugin,
  View.make(Draft, () => null),
  { shows: 'one', collections: [Books] },
);

const ADA: Computer = { id: 'ada', name: 'Ada-MacBook', online: true };

const STUDIO: Computer = { id: 'studio', name: 'Studio', online: true };

const emptyShelf = (breaks: Effect.Effect<never, string>) =>
  Server.server(BooksPlugin, {
    handlers: {
      add_book: () => Effect.die('not here'),
      mark_read: () => Effect.die('not here'),
      remove_book: () => Effect.die('not here'),
      watch_books: () =>
        Stream.concat(Stream.make([]), Stream.orDie(Stream.fromEffect(breaks))),
    },
  });

const opened = (
  session: Stream.Stream<Session>,
  storage = ReplicaMemory.shared().layer(),
  breaks: Effect.Effect<never, string> = Effect.never,
) =>
  Effect.gen(function* () {
    const { protocol } = yield* Effect.orDie(
      Server.test(BooksPlugin, emptyShelf(breaks), { computer: 'ada' }),
    );
    return yield* Runtime.scoped(page.Page.actor, {
      layer: Plugin.layer({
        transport: Transports.fake({
          session: Stream.concat(session, Stream.never),
          protocol: () => protocol as Layer.Layer<never> as never,
        }),
        collections: [Books],
        storage,
      }),
    });
  });

type Page = Effect.Success<ReturnType<typeof opened>>;

const until = (app: Page, holds: () => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 400; tries++) {
      if (holds()) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error(`it never held: ${app.root._tag}`);
  });

const draftIn = ({ root }: Page) =>
  root._tag === 'Shown'
    ? (root.children as unknown as { readonly app: LiveInstance<typeof Draft> })
        .app
    : null;

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const answer = (...computers: ReadonlyArray<Computer>): Session => ({
  account: 'test',
  computers,
});

it('opens on the Computer picked last time, however fast Connect answers', () =>
  live(
    Effect.gen(function* () {
      const storage = ReplicaMemory.shared().layer();
      const session = Stream.make(answer(ADA, STUDIO));
      yield* Effect.scoped(
        Effect.gen(function* () {
          const app = yield* opened(session, storage);
          yield* until(app, () => draftIn(app) !== null);
          app.root.send({ _tag: 'Picked', computer: 'studio' });
          yield* until(
            app,
            () => draftIn(app)?.props?.computer.id === 'studio',
          );
          yield* Effect.sleep('100 millis');
        }),
      );
      const again = yield* opened(session, storage);
      yield* until(again, () => draftIn(again) !== null);
      yield* Effect.sleep('200 millis');
      expect(draftIn(again)?.props?.computer.id).toBe('studio');
    }),
  ));

it('shows an app for the first time without waiting on a pick nobody made', () =>
  live(
    Effect.gen(function* () {
      const app = yield* opened(Stream.make(answer(ADA)));
      const from = Date.now();
      yield* until(app, () => draftIn(app) !== null);
      expect(Date.now() - from).toBeLessThan(1_000);
    }),
  ));

it('keeps what was typed when the only Computer goes away with nothing saved on it', () =>
  live(
    Effect.gen(function* () {
      const sessions = yield* SubscriptionRef.make(answer(ADA));
      const broken = yield* Deferred.make<never, string>();
      const app = yield* opened(
        SubscriptionRef.changes(sessions),
        undefined,
        Deferred.await(broken),
      );
      yield* until(app, () => draftIn(app)?.props?.computer.reachable === true);
      yield* until(app, () => app.root.data.saved.value.includes('ada'));
      draftIn(app)?.send({ _tag: 'Typed', text: 'Buy milk' });
      yield* Deferred.fail(broken, 'it went to sleep');
      yield* Effect.sleep('500 millis');
      yield* SubscriptionRef.set(sessions, answer({ ...ADA, online: false }));
      yield* until(
        app,
        () => draftIn(app)?.props?.computer.reachable === false,
      );
      yield* Effect.sleep('800 millis');
      expect(draftIn(app)?.model.text).toBe('Buy milk');
    }),
  ));
