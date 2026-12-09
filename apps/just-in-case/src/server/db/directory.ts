import { Effect } from 'effect';
import { emailOf, recipientsOf } from '../rpc/contract/index.ts';
import { vaultTable, type Connection } from './table.ts';
import type { VaultTable } from './vault.ts';

type TableNeeds = Effect.Services<ReturnType<typeof vaultTable.listings.get>>;

const LONGEST = 30;

const baseOf = (email: string) =>
  (email.split('@')[0] ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, LONGEST)
    .replace(/^-+|-+$/g, '') || 'someone';

const handleOf = (base: string, taken: number) =>
  taken === 0 ? base : `${base}-${taken + 1}`;

export interface Listed {
  readonly account: string;
  readonly email: string;
}

export interface Inviter {
  readonly account: string;
  readonly name: string;
  readonly email: string;
}

export interface Offer {
  readonly letters?: boolean;
  readonly location?: boolean;
}

export interface Answering {
  readonly email: string;
  readonly from: string;
  readonly accept: boolean;
}

export const directoryRecords = ({
  table,
  now,
}: {
  readonly table: VaultTable;
  readonly now: Effect.Effect<number>;
}) =>
  Effect.sync(() => {
    const stored = <A, E>(work: Effect.Effect<A, E, TableNeeds>) =>
      Effect.orDie(Effect.provideContext(work, table));

    const find = (handle: string) =>
      Effect.map(
        stored(
          vaultTable.listings.query('byHandle', {
            pk: { handle },
            '>=': null,
          }),
        ),
        ({ items }) =>
          items.find(({ meta }) => !meta._d)?.value.account ?? null,
      );

    const claim = ({ account, email }: Listed) =>
      Effect.gen(function* () {
        const known = yield* stored(vaultTable.listings.get({ account }));
        if (known !== null) {
          if (known.value.email !== email)
            yield* stored(
              vaultTable.listings.getAndUpdate({ account }, { email }),
            );
          return known.value.handle;
        }
        const base = baseOf(email);
        for (let taken = 0; ; taken += 1) {
          const handle = handleOf(base, taken);
          if ((yield* find(handle)) !== null) continue;
          yield* stored(vaultTable.listings.insert({ account, handle, email }));
          return handle;
        }
      });

    const offer = (
      inviter: Inviter,
      emails: ReadonlyArray<string>,
      { letters = false, location }: Offer,
    ) =>
      Effect.forEach(
        recipientsOf(emails, inviter.email),
        (email) =>
          Effect.gen(function* () {
            const known = yield* stored(
              vaultTable.connections.get({ email, from: inviter.account }),
            );
            if (known === null) {
              if (!letters && location !== true) return;
              yield* stored(
                vaultTable.connections.insert({
                  from: inviter.account,
                  email,
                  name: inviter.name,
                  status: 'pending',
                  invitedAt: yield* now,
                  answeredAt: null,
                  letters,
                  location: location === true,
                }),
              );
              return;
            }
            const was = known.value;
            const changed = {
              ...(was.name === inviter.name ? {} : { name: inviter.name }),
              ...(letters && !was.letters ? { letters } : {}),
              ...(location === undefined || location === was.location
                ? {}
                : { location }),
            };
            if (Object.keys(changed).length > 0)
              yield* stored(
                vaultTable.connections.getAndUpdate(
                  { email, from: inviter.account },
                  changed,
                ),
              );
          }),
        { discard: true },
      );

    const invite = (inviter: Inviter, emails: ReadonlyArray<string>) =>
      offer(inviter, emails, { letters: true });

    const share = (inviter: Inviter, email: string, location: boolean) =>
      offer(inviter, [email], { location });

    const sharingOf = (account: string) =>
      Effect.map(
        stored(
          vaultTable.connections.query(
            'byFrom',
            { pk: { from: account }, '>=': null },
            { excludeDeleted: true },
          ),
        ),
        ({ items }): ReadonlyArray<Connection> =>
          items.map(({ value }) => value).filter(({ location }) => location),
      );

    const connectionsOf = (email: string) =>
      Effect.map(
        stored(
          vaultTable.connections.query(
            'primary',
            { pk: { email: emailOf(email) }, '>=': null },
            { excludeDeleted: true },
          ),
        ),
        ({ items }): ReadonlyArray<Connection> =>
          items.map(({ value }) => value),
      );

    const answer = ({ email, from, accept }: Answering) =>
      Effect.gen(function* () {
        const key = { email: emailOf(email), from };
        if ((yield* stored(vaultTable.connections.get(key))) === null) return;
        yield* stored(
          vaultTable.connections.getAndUpdate(key, {
            status: accept ? 'accepted' : 'declined',
            answeredAt: yield* now,
          }),
        );
      });

    return { claim, find, invite, share, sharingOf, connectionsOf, answer };
  });

export type DirectoryRecords = Effect.Success<
  ReturnType<typeof directoryRecords>
>;
