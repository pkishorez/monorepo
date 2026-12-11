import { verifyBearerToken } from 'better-auth/oauth2';

import {
  accessTokenIdentity,
  authWorkerIssuer,
  authWorkerJwksUrl,
  type AccessTokenIdentity,
} from '../../../shared/index.js';

export const verifyAccessToken = async (
  url: string,
  resource: string,
  token: string,
): Promise<AccessTokenIdentity | null> => {
  try {
    return accessTokenIdentity(
      await verifyBearerToken(token, {
        verifyOptions: { issuer: authWorkerIssuer(url), audience: resource },
        jwksUrl: authWorkerJwksUrl(url),
      }),
    );
  } catch (error) {
    if (error instanceof Error && error.name === 'APIError') return null;
    throw error;
  }
};
