import { Effect } from 'effect';
import type { Lock, ReplicaStorageError } from '../../../contract/index.js';
import { OUTBOX } from './records.js';
import type { Records, Saved } from './records.js';

export interface SenderNeeds {
  readonly records: Pick<Records, 'kept' | 'refresh' | 'change'>;
  readonly lock: Lock;
  readonly wait: (failures: number) => Effect.Effect<void>;
  readonly canSend: (saved: Saved) => boolean;
  readonly send: (saved: Saved) => Effect.Effect<Sent>;
  readonly reread: (saved: Saved) => Effect.Effect<void>;
  readonly fork: (effect: Effect.Effect<void>) => void;
}

export type Sent =
  | { readonly _tag: 'Landed'; readonly reconcile: Effect.Effect<void> | null }
  | { readonly _tag: 'Failed'; readonly error: unknown }
  | { readonly _tag: 'Offline' };

export interface Sender {
  readonly start: () => void;
  readonly wake: () => void;
}

const UNSAVED_ERROR = {
  _tag: 'ReplicaMutationError',
  message: 'its error could not be saved',
};

type Step = 'idle' | 'next' | 'offline';

const isWaiting = ({ status }: Saved) =>
  status === 'queued' || status === 'pending';

export const makeSender = (needs: SenderNeeds): Sender => {
  const { records } = needs;
  const busy = new Set<string>();
  const sleepers = new Set<() => void>();
  let wakes = 0;

  const wake = () => {
    wakes += 1;
    const told = [...sleepers];
    sleepers.clear();
    for (const tell of told) tell();
  };

  const woken = Effect.callback<void>((resume) => {
    const tell = () => resume(Effect.void);
    sleepers.add(tell);
    return Effect.sync(() => void sleepers.delete(tell));
  });

  const isNext = (saved: Saved) => isWaiting(saved) && needs.canSend(saved);

  const isWork = (saved: Saved) =>
    saved.status === 'landed' || saved.status === 'pending' || isNext(saved);

  const insist = <A>(
    save: Effect.Effect<A, ReplicaStorageError>,
    failures = 1,
  ): Effect.Effect<A> =>
    save.pipe(
      Effect.catchTag('ReplicaStorageError', () =>
        Effect.andThen(
          needs.wait(failures),
          Effect.suspend(() => insist(save, failures + 1)),
        ),
      ),
    );

  const landed = (saved: Saved, reconcile: Effect.Effect<void>) =>
    Effect.gen(function* () {
      const kept = yield* insist(
        records.change(saved.id, (now) => ({ ...now, status: 'landed' })),
      );
      if (kept === undefined) return;
      yield* reconcile;
      yield* insist(records.change(saved.id, () => 'remove'));
    });

  const recovered = (saved: Saved) =>
    saved.status === 'landed'
      ? landed(saved, needs.reread(saved))
      : Effect.asVoid(
          records.change(saved.id, (now) =>
            now.status === 'pending' ? { ...now, status: 'queued' } : 'leave',
          ),
        );

  const failed = (saved: Saved, error: unknown) =>
    records.change(saved.id, (now) => ({ ...now, status: 'failed', error }));

  const finish = (saved: Saved, sent: Sent) => {
    switch (sent._tag) {
      case 'Offline':
        return Effect.as(recovered(saved), 'offline' as const);
      case 'Failed':
        return failed(saved, sent.error).pipe(
          Effect.catchTag('ReplicaStorageError', () =>
            insist(failed(saved, UNSAVED_ERROR)),
          ),
          Effect.as('next' as const),
        );
      case 'Landed':
        return Effect.as(
          landed(saved, sent.reconcile ?? needs.reread(saved)),
          'next' as const,
        );
    }
  };

  const step = (queue: string) =>
    Effect.gen(function* () {
      yield* records.refresh;
      const line = records.kept().filter((saved) => saved.queue === queue);
      for (const saved of line)
        if (isWork(saved) && !isNext(saved)) yield* recovered(saved);
      const next = line.find(isNext);
      if (next === undefined) return 'idle';
      const begun = yield* records.change(next.id, (now) =>
        isWaiting(now)
          ? { ...now, status: 'pending', attempts: now.attempts + 1 }
          : 'leave',
      );
      if (begun === undefined) return 'next';
      return yield* finish(begun, yield* needs.send(begun));
    }).pipe(
      Effect.catchTag('ReplicaStorageError', () =>
        Effect.succeed<Step>('offline'),
      ),
    ) as Effect.Effect<Step>;

  const drain = (queue: string) =>
    Effect.gen(function* () {
      let failures = 0;
      while (true) {
        const seen = wakes;
        const did = yield* step(queue);
        if (did === 'idle') return;
        failures = did === 'offline' && seen === wakes ? failures + 1 : 0;
        if (failures === 0) continue;
        yield* Effect.raceFirst(needs.wait(failures), woken);
        if (seen !== wakes) failures = 0;
      }
    });

  const start = (): void => {
    for (const { queue } of records.kept().filter(isWork)) {
      if (busy.has(queue)) continue;
      busy.add(queue);
      needs.fork(
        needs.lock(`${OUTBOX}/line/${queue}`, drain(queue)).pipe(
          Effect.ensuring(Effect.sync(() => void busy.delete(queue))),
          Effect.andThen(Effect.sync(start)),
          Effect.catchCause((cause) =>
            Effect.logWarning(
              `[@kestack/replica-toolkit] the queue ${queue} stopped`,
              cause,
            ),
          ),
        ),
      );
    }
  };

  return { start, wake };
};
