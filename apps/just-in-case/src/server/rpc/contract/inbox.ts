import { Effect } from 'effect';
import type { Inbox, Invite, Place, Places, Sender, Spot } from './records.ts';

interface Connection {
  readonly from: string;
  readonly name: string;
  readonly status: 'pending' | 'accepted' | 'declined';
  readonly invitedAt: number;
  readonly letters: boolean;
  readonly location: boolean;
}

interface Shared {
  readonly email: string;
  readonly status: 'pending' | 'accepted' | 'declined';
}

const invitesOf = (
  connections: ReadonlyArray<Connection>,
): ReadonlyArray<Invite> =>
  connections
    .filter(({ status }) => status === 'pending')
    .map(({ from, name, invitedAt, letters, location }) => ({
      from,
      name,
      invitedAt,
      letters,
      location,
    }))
    .sort((a, b) => b.invitedAt - a.invitedAt);

export const inboxOf = <E>(
  connections: ReadonlyArray<Connection>,
  sharedFrom: (from: string) => Effect.Effect<Sender, E>,
) =>
  Effect.gen(function* () {
    const senders = yield* Effect.forEach(
      connections.filter(({ status }) => status === 'accepted'),
      ({ from }) => sharedFrom(from),
      { concurrency: 'unbounded' },
    );
    const inbox: Inbox = {
      invites: invitesOf(connections),
      senders: senders
        .filter(({ letters }) => letters.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
    return inbox;
  });

export const placesOf = <E>(
  connections: ReadonlyArray<Connection>,
  sharing: ReadonlyArray<Shared>,
  whereabouts: (from: string) => Effect.Effect<Spot | null, E>,
) =>
  Effect.gen(function* () {
    const people = yield* Effect.forEach(
      connections.filter(
        ({ status, location }) => status === 'accepted' && location,
      ),
      ({ from, name }) =>
        Effect.map(whereabouts(from), (spot): Place => ({ from, name, spot })),
      { concurrency: 'unbounded' },
    );
    const places: Places = {
      invites: invitesOf(connections),
      people: [...people].sort((a, b) => a.name.localeCompare(b.name)),
      sharing: sharing
        .map(({ email, status }) => ({ email, status }))
        .sort((a, b) => a.email.localeCompare(b.email)),
    };
    return places;
  });
