import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import type { AnyCollection } from './connect.js';

export interface SavedService {
  readonly among: (
    computers: ReadonlyArray<string>,
  ) => Stream.Stream<ReadonlyArray<string>>;
}

export class Saved extends Context.Service<Saved, SavedService>()(
  '@kestack/connect-plugin/Saved',
) {}

const savedIn = (collection: AnyCollection) =>
  Replica.query('Connect.Saved', {
    requires: { rows: collection },
    args: Schema.Struct({ computer: Schema.String }),
    query:
      ({ computer }, { rows }) =>
      (q) =>
        q.from({ row: rows.at({ computer }).cachedOnly() }),
  });

type Needs = Stream.Services<
  ReturnType<ReturnType<typeof savedIn>['effect']['stream']>
>;

export const savedLayer = (collections: ReadonlyArray<AnyCollection>) => {
  const [first] = collections;
  const none = Stream.concat(Stream.make([]), Stream.never);
  if (first === undefined) return Layer.succeed(Saved, { among: () => none });
  const query = savedIn(first);
  return Layer.effect(
    Saved,
    Effect.map(Effect.context<Needs>(), (context) => {
      const savedOn = (computer: string) =>
        query.effect.stream({ computer }).pipe(
          Stream.filter(({ _tag }) => _tag !== 'Pending'),
          Stream.map((result) => result._tag === 'Success' && result.at > 0),
          Stream.changes,
          Stream.provideContext(context),
        );
      return {
        among: (computers: ReadonlyArray<string>) =>
          computers.length === 0
            ? none
            : Stream.zipLatestAll(...computers.map(savedOn)).pipe(
                Stream.map((saved) => computers.filter((_, at) => saved[at])),
              ),
      };
    }),
  );
};
