import { Context, Effect, Layer, Queue, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { Replica, type ReplicaOf } from '@kestack/std-toolkit/replica';

type AnyReplica = ReplicaOf<string, any, any, any>;

export interface SavedService {
  readonly among: (
    computers: ReadonlyArray<string>,
  ) => Stream.Stream<ReadonlyArray<string>>;
}

export class Saved extends Context.Service<Saved, SavedService>()(
  '@kestack/connect-plugin/Saved',
) {}

type Answer = {
  readonly _tag: 'Pending' | 'Success' | 'Failure';
  readonly value?: ReadonlyArray<unknown> | null;
};

const SETTLES = '300 millis';

const keeps = (answer: Answer) =>
  answer._tag === 'Success' ||
  (answer._tag === 'Failure' && (answer.value ?? []).length > 0);

const settled = (answer: Answer) =>
  keeps(answer)
    ? Stream.make(true)
    : Stream.fromEffect(Effect.as(Effect.sleep(SETTLES), false));

const readOf = (replica: AnyReplica) => {
  const [first] = Object.keys(
    (replica as unknown as { readonly options: { collections: object } })
      .options.collections,
  );
  return Replica.read(`Saved.${replica.name}`, {
    uses: [replica],
    args: Schema.Struct({ computer: Schema.String }),
    query:
      ({ computer }) =>
      (q) =>
        q.from({ row: (replica as any).at(computer)[first!] }),
  }).follow(() => ({ computer: '' })).read as unknown as (given: {
    readonly args: { readonly computer: string };
    readonly set: (answer: Answer) => Effect.Effect<void>;
  }) => Effect.Effect<never, never, Scope.Scope>;
};

const onEach = (
  computers: ReadonlyArray<string>,
  on: (computer: string) => Stream.Stream<boolean>,
): Stream.Stream<ReadonlyArray<string>> => {
  if (computers.length === 0)
    return Stream.concat(Stream.make([]), Stream.never);
  return Stream.mergeAll(
    computers.map((computer) =>
      Stream.map(on(computer), (kept) => ({ computer, kept })),
    ),
    { concurrency: 'unbounded' },
  ).pipe(
    Stream.scan(
      () => new Map<string, boolean>(),
      (known, { computer, kept }) => new Map(known).set(computer, kept),
    ),
    Stream.filter((known) => known.size === computers.length),
    Stream.map((known) =>
      computers.filter((computer) => known.get(computer) === true),
    ),
  );
};

export const savedLayer = (replicas: ReadonlyArray<AnyReplica>) => {
  const [first] = replicas;
  if (first === undefined)
    return Layer.succeed(Saved, {
      among: () => Stream.concat(Stream.make([]), Stream.never),
    });
  const read = readOf(first);
  return Layer.effect(
    Saved,
    Effect.map(first, (bound) => {
      const found = new Set<string>();
      return {
        among: (computers: ReadonlyArray<string>) =>
          onEach(computers, (computer) =>
            Stream.callback<Answer>((queue) =>
              read({
                args: { computer },
                set: (answer) => Effect.asVoid(Queue.offer(queue, answer)),
              }).pipe(Effect.provideService(first, bound)),
            ).pipe(
              Stream.switchMap(settled),
              Stream.map((kept) => {
                if (kept) found.add(computer);
                return found.has(computer);
              }),
              Stream.changes,
            ),
          ),
      };
    }),
  );
};
