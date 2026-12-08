import { Effect, Option, Schema, Stream, SubscriptionRef } from 'effect';
import {
  vaultRecords,
  type VaultTable,
  type Writer,
} from '../../../server/db/index.ts';
import { Time } from '../../time/contract/index.ts';
import { Vault, VaultUnavailable } from '../contract/index.ts';
import { linkFor } from './links.ts';

export const VaultMode = Schema.Literals(['answering', 'slow', 'unreachable']);
export type VaultMode = typeof VaultMode.Type;

export const VaultState = Schema.Struct({ vault: VaultMode });
export type VaultState = typeof VaultState.Type;

const unreachable = new VaultUnavailable({
  reason: 'Couldn’t reach your vault. Check your connection and try again.',
});

export const vaultOver = (
  state: SubscriptionRef.SubscriptionRef<VaultState>,
  table: VaultTable,
) =>
  Effect.gen(function* () {
    const time = yield* Time;
    const records = yield* vaultRecords({
      table,
      now: time.now,
      linkFor: ({ name }, to, taken) =>
        Effect.succeed(linkFor(name, to, taken)),
    });

    const modes = SubscriptionRef.changes(state).pipe(
      Stream.map(({ vault }) => vault),
    );

    const reach = modes.pipe(
      Stream.filter((mode) => mode !== 'slow'),
      Stream.runHead,
      Effect.flatMap((first) =>
        Option.contains(first, 'unreachable')
          ? Effect.fail(unreachable)
          : Effect.void,
      ),
    );

    const goesDown = modes.pipe(
      Stream.filter((mode) => mode === 'unreachable'),
      Stream.mapEffect(() => Effect.fail(unreachable)),
    );

    const reached = <A>(stream: Stream.Stream<A>) =>
      Stream.merge(Stream.unwrap(Effect.as(reach, stream)), goesDown, {
        haltStrategy: 'either',
      });

    const writer = (account: string) =>
      Effect.map(records.nameOf(account), (name): Writer => ({
        account,
        name,
      }));

    const vault = Vault.of({
      letters: (account, after) => reached(records.letters(account, after)),
      save: (account, draft) =>
        Effect.andThen(
          reach,
          Effect.flatMap(writer(account), (who) => records.save(who, draft)),
        ),
      remove: (account, id) =>
        Effect.andThen(reach, records.remove(account, id)),
      pulse: (account) => reached(records.pulse(account)),
      checkIn: (author) => Effect.andThen(reach, records.checkIn(author)),
      setWait: (account, waitDays) =>
        Effect.andThen(
          reach,
          Effect.flatMap(writer(account), (who) =>
            records.setWait(who, waitDays),
          ),
        ),
      open: (link) => Effect.andThen(reach, records.open(link)),
    });

    return { vault, wroteElsewhere: records.wroteElsewhere };
  });
