import type { User } from './user.js';

export interface AccessTokenIdentity {
  user: { id: string; email: string; name: string };
  client: { id: string };
  scopes: string[];
}

export const accessTokenUserClaims = ({
  email,
  name,
}: Pick<User, 'email' | 'name'>) => ({ email, name });

interface AccessTokenClaims {
  sub: string;
  client_id: string;
  scope?: string;
  email: string;
  name?: string;
}

export const accessTokenIdentity = (
  verifiedClaims: Readonly<Record<string, unknown>>,
): AccessTokenIdentity => {
  const { sub, client_id, scope, email, name } =
    verifiedClaims as unknown as AccessTokenClaims;
  return {
    user: { id: sub, email, name: name ?? '' },
    client: { id: client_id },
    scopes: scope ? scope.split(' ') : [],
  };
};
