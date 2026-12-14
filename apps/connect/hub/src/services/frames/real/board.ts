import { Effect, PubSub, Stream, SubscriptionRef } from 'effect';
import type { InstalledPage, SharedLink } from '@kestack/connect-host-contract';
import type { FrameAt, FrameEvent } from '../contract/index.ts';

export interface Shown {
  readonly installed: InstalledPage | null;
  readonly links: ReadonlyArray<SharedLink>;
  readonly version: string | null;
}

const NOTHING_SHOWN: Shown = { installed: null, links: [], version: null };

const keyOf = ({ plugin, account }: FrameAt) => `${plugin}/${account}`;

const sameAt = (one: FrameAt, other: FrameAt) =>
  one.plugin === other.plugin && one.account === other.account;

const sameShown = (one: Shown, other: Shown) =>
  JSON.stringify(one) === JSON.stringify(other);

export const makeBoard = Effect.gen(function* () {
  const shown = yield* SubscriptionRef.make<ReadonlyMap<string, Shown>>(
    new Map(),
  );
  const bus = yield* PubSub.unbounded<{
    readonly at: FrameAt;
    readonly event: FrameEvent;
  }>();

  const shownAt = (at: FrameAt) =>
    SubscriptionRef.changes(shown).pipe(
      Stream.map((all) => all.get(keyOf(at)) ?? NOTHING_SHOWN),
      Stream.changesWith(sameShown),
    );

  const showing =
    <K extends keyof Shown>(field: K) =>
    (at: FrameAt, values: Stream.Stream<Shown[K]>) => {
      const put = (value: Shown[K]) =>
        SubscriptionRef.update(shown, (all) =>
          new Map(all).set(keyOf(at), {
            ...(all.get(keyOf(at)) ?? NOTHING_SHOWN),
            [field]: value,
          }),
        );
      return Stream.runForEach(values, put).pipe(
        Effect.ensuring(put(NOTHING_SHOWN[field])),
      );
    };

  return {
    emit: (at: FrameAt, event: FrameEvent) =>
      Effect.asVoid(PubSub.publish(bus, { at, event })),
    events: (at: FrameAt) =>
      Stream.fromPubSub(bus).pipe(
        Stream.filter((each) => sameAt(each.at, at)),
        Stream.map(({ event }) => event),
      ),
    shownAt,
    shownNow: (at: FrameAt) =>
      Effect.map(
        SubscriptionRef.get(shown),
        (all) => all.get(keyOf(at)) ?? NOTHING_SHOWN,
      ),
    showing,
  };
});

export type Board = Effect.Success<typeof makeBoard>;
