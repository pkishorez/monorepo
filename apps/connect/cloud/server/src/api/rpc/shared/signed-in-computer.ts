import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';

export const signedInComputer = Effect.map(Authz.User, (principal) =>
  principal.kind === 'session'
    ? { userId: principal.user.id, signInId: principal.session.id }
    : null,
);
