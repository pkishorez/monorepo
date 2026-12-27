import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';

export const userId = Effect.map(Authz.User, ({ user }) => user.id);
