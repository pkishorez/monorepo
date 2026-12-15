import { Effect, Layer, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Fake, FakeWorld, type Story } from '@kestack/kabuki/fake';
import { Plugin as Server } from '../server.ts';
import { fakeConnect, Plugin, Replica } from '../ui.ts';
import { BooksPlugin, booksServer, watchBooks } from './books.ts';

export const Books = Plugin.collection('books', {
  plugin: BooksPlugin,
  from: watchBooks,
});

export const BooksOn = Replica.query('BooksPageOn', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { books }) =>
    (q) =>
      q.from({ book: books.at({ computer }) }),
});

export const Shelf = Actor.define('Shelf', {
  requires: Replica.requires(BooksOn),
  props: Plugin.One,
  data: { books: BooksOn.data },
}).build({
  data: {
    books: BooksOn.read(({ props }) => ({ computer: props.computer.id })),
  },
});

export const Library = Actor.define('Library', { props: Plugin.All }).build({});

const World = Schema.Struct(fakeConnect.fields);

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: fakeConnect.initial,
  controls: fakeConnect.controls(World),
  layer: (state) =>
    Layer.unwrap(
      Effect.map(
        fakeConnect.serving(state, (computer) =>
          Effect.map(
            Effect.orDie(
              Server.test(
                BooksPlugin,
                booksServer([{ id: computer, title: 'Dune', read: false }]),
                { computer },
              ),
            ),
            ({ protocol }) => protocol,
          ),
        ),
        (given) => Plugin.layer({ collections: [Books], ...given }),
      ),
    ),
});

export const worldOf = (stories: Parameters<typeof Story.list>[0]) =>
  fakeConnect.withAgent(
    BooksPlugin,
    FakeWorld.make([connect], { stories: stories as never }),
  );
