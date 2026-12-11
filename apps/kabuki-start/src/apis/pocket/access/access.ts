import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';

export const asCaller = <A, E, R>(
  work: (userId: string) => Effect.Effect<A, E, R>,
) => Effect.flatMap(Authz.User, ({ user }) => work(user.id));

export const ownCursor = <T extends { readonly userId: string }, M>(
  cursor: { readonly value: T; readonly meta: M } | null,
  userId: string,
) =>
  cursor === null ? null : { ...cursor, value: { ...cursor.value, userId } };
