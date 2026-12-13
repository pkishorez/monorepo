import { Effect, Layer, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Fake, FakeWorld, type Story } from '@kestack/kabuki/fake';
import { Replica } from '@kestack/std-toolkit/replica';
import { Plugin as Server } from '../server/index.ts';
import { fakeConnect, Plugin } from '../ui/index.ts';
import { BooksPlugin, booksServer, watchBooks } from './books.ts';

export const Books = Plugin.replica(BooksPlugin, {
  books: { from: watchBooks },
});

export const BooksOn = Replica.read('BooksPageOn', {
  uses: [Books],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q.from({ book: Books.at(computer).books }),
});

export const Shelf = Actor.define('Shelf', {
  requires: [Books],
  props: Plugin.One,
  data: { books: BooksOn.result },
}).build({
  data: {
    books: BooksOn.follow(({ props }) => ({ computer: props.computer.id })),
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
        (given) => Plugin.layer({ replicas: [Books], ...given }),
      ),
    ),
});

export const worldOf = (stories: Parameters<typeof Story.list>[0]) =>
  fakeConnect.withAgent(
    BooksPlugin,
    FakeWorld.make([connect], { stories: stories as never }),
  );
