import { verifyBearerToken } from 'better-auth/oauth2';

import {
  accessTokenIdentity,
  authWorkerIssuer,
  authWorkerJwksUrl,
  type AccessTokenIdentity,
} from '../../../shared/index.js';

interface VerifiedAccessToken {
  readonly identity: AccessTokenIdentity;
  readonly expiresAt: number;
}

export const verifyAccessToken = async (
  url: string,
  resource: string,
  token: string,
): Promise<VerifiedAccessToken | null> => {
  try {
    const claims = await verifyBearerToken(token, {
      verifyOptions: { issuer: authWorkerIssuer(url), audience: resource },
      jwksUrl: authWorkerJwksUrl(url),
    });
    return {
      identity: accessTokenIdentity(claims),
      expiresAt: (claims.exp ?? 0) * 1000,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'APIError') return null;
    throw error;
  }
};
