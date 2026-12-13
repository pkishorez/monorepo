import { type Effect, Stream } from 'effect';

type Heard<A> =
  | { readonly _tag: 'Asked' }
  | { readonly _tag: 'Listed'; readonly all: ReadonlyArray<A> }
  | { readonly _tag: 'Changed'; readonly one: A };

interface Known<A> {
  readonly listsAsked: number;
  readonly all: ReadonlyArray<{ readonly one: A; readonly heardUnder: number }>;
}

const newestKept = <A extends { readonly id: string }>(
  known: Known<A>,
  heard: Heard<A>,
): Known<A> => {
  switch (heard._tag) {
    case 'Asked':
      return { ...known, listsAsked: known.listsAsked + 1 };
    case 'Changed':
      return {
        ...known,
        all: [
          ...known.all.filter(({ one }) => one.id !== heard.one.id),
          { one: heard.one, heardUnder: known.listsAsked },
        ],
      };
    case 'Listed': {
      const newer = known.all.filter(
        ({ heardUnder }) => heardUnder >= known.listsAsked,
      );
      const listed = heard.all
        .filter((one) => !newer.some((each) => each.one.id === one.id))
        .map((one) => ({ one, heardUnder: known.listsAsked }));
      return { ...known, all: [...listed, ...newer] };
    }
  }
};

export const followed = <A extends { readonly id: string }>(
  list: Effect.Effect<ReadonlyArray<A>>,
  relist: Stream.Stream<void>,
  changes: Stream.Stream<A>,
): Stream.Stream<ReadonlyArray<A>> =>
  Stream.merge(
    Stream.concat(Stream.make(undefined), relist).pipe(
      Stream.flatMap(() =>
        Stream.concat(
          Stream.succeed<Heard<A>>({ _tag: 'Asked' }),
          Stream.fromEffect(list).pipe(
            Stream.map((all): Heard<A> => ({ _tag: 'Listed', all })),
          ),
        ),
      ),
    ),
    changes.pipe(Stream.map((one): Heard<A> => ({ _tag: 'Changed', one }))),
  ).pipe(
    Stream.scan<Known<A>, Heard<A>>(
      () => ({ listsAsked: 0, all: [] }),
      newestKept,
    ),
    Stream.changesWith((one, other) => one.all === other.all),
    Stream.map(({ all }) => all.map(({ one }) => one)),
  );
