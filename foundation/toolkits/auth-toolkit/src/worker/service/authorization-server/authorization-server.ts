import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import { jwt } from 'better-auth/plugins';
import { cimd } from '@better-auth/cimd';
import { oauthProvider } from '@better-auth/oauth-provider';
import { AUTH_PAGES, accessTokenUserClaims } from '../../../shared/index.js';
import {
  codeHash,
  OPENID_SCOPES,
  type ThirdPartyApis,
} from '../shared/index.js';
import { alwaysAsk } from './always-ask.js';
import { stillAllowed } from './still-allowed.js';
import { workerClientMetadataFetch } from './client-metadata-fetch.js';

const ACCESS_TOKEN_SECONDS = 10 * 60;

export const authorizationServerOptions = ({
  scopes,
  outdated,
}: ThirdPartyApis): Pick<BetterAuthOptions, 'plugins' | 'disabledPaths'> => ({
  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    oauthProvider({
      loginPage: AUTH_PAGES.login,
      consentPage: AUTH_PAGES.consent,
      grantTypes: ['authorization_code', 'refresh_token'],
      scopes: [...Object.keys(OPENID_SCOPES), ...scopes],
      resources: outdated,
      resourceSeedMode: 'overwrite',
      enforcePerClientResources: false,
      accessTokenExpiresIn: ACCESS_TOKEN_SECONDS,
      storeTokens: { hash: codeHash },
      customAccessTokenClaims: ({ user }) =>
        user ? accessTokenUserClaims(user) : {},
    }) as BetterAuthPlugin,
    alwaysAsk(),
    stillAllowed(),
    cimd({
      fetchClientMetadataResource: workerClientMetadataFetch,
      metadataProfile: 'mcp-2026-07-28',
    }) as BetterAuthPlugin,
  ],
  disabledPaths: ['/token'],
});
