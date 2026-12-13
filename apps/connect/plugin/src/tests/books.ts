import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Action, Plugin } from '../define/index.ts';
import { Plugin as Server } from '../server/index.ts';

export const Book = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  read: Schema.Boolean,
});
export type Book = typeof Book.Type;

export class NoSuchBook extends Schema.TaggedError<NoSuchBook>()('NoSuchBook', {
  id: Schema.String,
}) {}

export const addBook = Action.mutation('add_book', {
  for: 'rpc',
  risk: 'safe',
  input: { title: Schema.String },
  output: Book,
});

export const removeBook = Action.mutation('remove_book', {
  for: 'rpc',
  risk: 'danger',
  input: { id: Schema.String },
  output: Schema.Struct({ removed: Schema.String }),
  error: NoSuchBook,
});

export const watchBooks = Action.stream('watch_books', {
  output: Schema.Array(Book),
});

export const BooksPlugin = Plugin.define({
  name: 'books',
  title: 'Books',
  about: 'Books kept on each Computer.',
  minCli: '0.0.0',
  actions: [addBook, removeBook, watchBooks],
});

class Shelf extends Context.Service<
  Shelf,
  SubscriptionRef.SubscriptionRef<ReadonlyArray<Book>>
>()('Test/Shelf') {}

let made = 0;

export const booksServer = (start: ReadonlyArray<Book> = []) =>
  Server.server<typeof BooksPlugin, Shelf>(BooksPlugin, {
    layer: Layer.effect(Shelf, SubscriptionRef.make(start)),
    handlers: {
      add_book: ({ title }) =>
        Effect.flatMap(Shelf, (shelf) => {
          const book = { id: `book-${++made}`, title, read: false };
          return Effect.as(
            SubscriptionRef.update(shelf, (books) => [...books, book]),
            book,
          );
        }),
      remove_book: ({ id }) =>
        Effect.flatMap(Shelf, (shelf) =>
          Effect.flatMap(SubscriptionRef.get(shelf), (books) =>
            books.some((book) => book.id === id)
              ? Effect.as(
                  SubscriptionRef.set(
                    shelf,
                    books.filter((book) => book.id !== id),
                  ),
                  { removed: id },
                )
              : Effect.fail(new NoSuchBook({ id })),
          ),
        ),
      watch_books: () =>
        Stream.unwrap(Effect.map(Shelf, SubscriptionRef.changes)),
    },
  });
