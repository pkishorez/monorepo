import { Effect } from 'effect';
import { Authz, type Principal } from '@kestack/auth-toolkit';
import type { Answering, Connection, Inviter } from '../../../db/index.ts';
import {
  inboxOf,
  PeopleApi,
  placesOf,
  type Sender,
  type Spot,
} from '../../contract/index.ts';

export interface People {
  readonly invite: (
    inviter: Inviter,
    emails: ReadonlyArray<string>,
  ) => Effect.Effect<void>;
  readonly share: (
    inviter: Inviter,
    email: string,
    location: boolean,
  ) => Effect.Effect<void>;
  readonly connectionsOf: (
    email: string,
  ) => Effect.Effect<ReadonlyArray<Connection>>;
  readonly sharingOf: (
    account: string,
  ) => Effect.Effect<ReadonlyArray<Connection>>;
  readonly answer: (answering: Answering) => Effect.Effect<void>;
  readonly sharedFrom: (
    account: string,
    email: string,
  ) => Effect.Effect<Sender>;
  readonly whereaboutsOf: (
    account: string,
    email: string,
  ) => Effect.Effect<Spot | null>;
}

const inviterOf = ({ user }: Principal): Inviter => ({
  account: user.id,
  name: user.name,
  email: user.email,
});

export const peopleHandlers = (people: People) =>
  PeopleApi.toLayer({
    Invite: ({ emails }) =>
      Effect.flatMap(Authz.User, (principal) =>
        people.invite(inviterOf(principal), emails),
      ),
    Inbox: () =>
      Effect.gen(function* () {
        const { user } = yield* Authz.User;
        return yield* inboxOf(yield* people.connectionsOf(user.email), (from) =>
          people.sharedFrom(from, user.email),
        );
      }),
    Answer: ({ from, accept }) =>
      Effect.flatMap(Authz.User, ({ user }) =>
        people.answer({ email: user.email, from, accept }),
      ),
    Share: ({ email, location }) =>
      Effect.flatMap(Authz.User, (principal) =>
        people.share(inviterOf(principal), email, location),
      ),
    Places: () =>
      Effect.gen(function* () {
        const { user } = yield* Authz.User;
        return yield* placesOf(
          yield* people.connectionsOf(user.email),
          yield* people.sharingOf(user.id),
          (from) => people.whereaboutsOf(from, user.email),
        );
      }),
  });
