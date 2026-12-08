import { Effect, Option, Schema, Stream, SubscriptionRef } from 'effect';
import {
  directoryRecords,
  vaultRecords,
  type VaultTable,
} from '../../../server/db/index.ts';
import { DAY, inboxOf, placesOf } from '../../../server/rpc/contract/index.ts';
import { Time } from '../../time/contract/index.ts';
import { Vault, VaultUnavailable, type Author } from '../contract/index.ts';
import { linkFor } from './links.ts';

export const VaultMode = Schema.Literals(['answering', 'slow', 'unreachable']);
export type VaultMode = typeof VaultMode.Type;

export const VaultState = Schema.Struct({ vault: VaultMode });
export type VaultState = typeof VaultState.Type;

export interface Elsewhere {
  readonly to: string;
  readonly body: string;
  readonly opensInDays: number;
  readonly public: boolean;
  readonly recipients: ReadonlyArray<string>;
}

export interface Point {
  readonly lat: number;
  readonly lng: number;
}

const ACCURACY = 20;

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
      linkFor: (from, to, taken) => Effect.succeed(linkFor(from, to, taken)),
    });
    const directory = yield* directoryRecords({ table, now: time.now });
    const version = yield* SubscriptionRef.make(0);

    const touched = <A, E>(work: Effect.Effect<A, E>) =>
      Effect.tap(work, () => SubscriptionRef.update(version, (n) => n + 1));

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

    const met = ({ account, name, email }: Author) =>
      Effect.flatMap(directory.claim({ account, email }), (handle) =>
        records.met({ account, name, handle }),
      );

    const invited = (author: Author, emails: ReadonlyArray<string>) =>
      directory.invite(author, emails);

    const inboxOnce = ({ email }: Author) =>
      Effect.flatMap(directory.connectionsOf(email), (connections) =>
        inboxOf(connections, (from) => records.sharedWith(from, email)),
      );

    const placesOnce = ({ account, email }: Author) =>
      Effect.gen(function* () {
        return yield* placesOf(
          yield* directory.connectionsOf(email),
          yield* directory.sharingOf(account),
          records.whereabouts,
        );
      });

    const vault = Vault.of({
      letters: (account, after) => reached(records.letters(account, after)),
      save: (author, draft) =>
        Effect.andThen(
          reach,
          touched(
            Effect.tap(records.save(author.account, draft), () =>
              invited(author, draft.recipients),
            ),
          ),
        ),
      remove: (account, id) =>
        Effect.andThen(reach, touched(records.remove(account, id))),
      me: (author) => Effect.andThen(reach, met(author)),
      open: (link) => Effect.andThen(reach, records.open(link)),
      profile: (handle) => Effect.andThen(reach, records.profile(handle)),
      inbox: (reader) =>
        reached(
          Stream.merge(SubscriptionRef.changes(version), time.changes).pipe(
            Stream.mapEffect(() => inboxOnce(reader)),
          ),
        ),
      answer: (reader, { from, accept }) =>
        Effect.andThen(
          reach,
          touched(directory.answer({ email: reader.email, from, accept })),
        ),
      share: (author, { email, location }) =>
        Effect.andThen(
          reach,
          touched(directory.share(author, email, location)),
        ),
      places: (reader) =>
        reached(
          Stream.merge(SubscriptionRef.changes(version), time.changes).pipe(
            Stream.mapEffect(() => placesOnce(reader)),
          ),
        ),
      move: ({ account }, spot) =>
        Effect.andThen(reach, touched(records.moved(account, spot))),
    });

    const wrote = (author: Author, { opensInDays, ...letter }: Elsewhere) =>
      touched(
        Effect.gen(function* () {
          const { handle } = yield* met(author);
          const at = yield* time.now;
          yield* records.wroteElsewhere(
            { account: author.account, name: author.name, handle },
            { ...letter, opensAt: at + opensInDays * DAY },
          );
          yield* invited(author, letter.recipients);
        }),
      );

    const stands = (account: string, point: Point) =>
      Effect.flatMap(time.now, (at) =>
        records.moved(account, { ...point, accuracy: ACCURACY, at }),
      );

    const sharesLocation = (
      author: Author,
      reader: string,
      point: Point,
      accepted: boolean,
    ) =>
      touched(
        Effect.gen(function* () {
          yield* met(author);
          yield* stands(author.account, point);
          yield* directory.share(author, reader, true);
          if (accepted)
            yield* directory.answer({
              email: reader,
              from: author.account,
              accept: true,
            });
        }),
      );

    const moves = (account: string, point: Point) =>
      touched(stands(account, point));

    return { vault, wrote, sharesLocation, moves };
  });
