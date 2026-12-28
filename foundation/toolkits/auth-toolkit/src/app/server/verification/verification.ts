import { Effect } from 'effect';

import { bearerToken } from '../../guard/index.js';
import type { Resolution, Resolve } from '../contract/index.js';
import { verifyAccessToken } from './access-token.js';
import { verifySignIn, type AuthService } from './session.js';

interface Target {
  readonly url: string;
  readonly resource?: string | undefined;
  readonly service?: AuthService | undefined;
}

const resolve = async (
  { url, resource, service }: Target,
  request: Request,
): Promise<Resolution | null> => {
  const token = bearerToken(request.headers);
  if (token !== null && resource !== undefined) {
    const accessToken = await verifyAccessToken(url, resource, token);
    if (accessToken !== null) {
      return {
        principal: { kind: 'token', ...accessToken.identity },
        refreshedCookies: [],
        expiresAt: accessToken.expiresAt,
      };
    }
  }

  const verified = await verifySignIn(url, request, service);
  return verified === null
    ? null
    : {
        principal: {
          kind: 'session',
          session: {
            id: verified.session.id,
            expiresAt: new Date(verified.session.expiresAt),
          },
          app: verified.session.app,
          user: {
            id: verified.user.id,
            email: verified.user.email,
            name: verified.user.name,
          },
        },
        refreshedCookies: verified.refreshedCookies,
      };
};

export const resolver =
  (target: Target): Resolve =>
  (request) =>
    Effect.tryPromise(() => resolve(target, request));
