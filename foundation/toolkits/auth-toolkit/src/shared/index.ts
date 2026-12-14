export {
  AUTH_API_PATH,
  AUTH_PAGES,
  PAGES_API_PATH,
  authWorkerApiUrl,
  authWorkerIssuer,
  authWorkerJwksUrl,
} from './addresses.js';
export {
  ADD_ACCOUNT,
  OAUTH_QUERY,
  RETURN_TO,
  deviceHref,
  loginHref,
  oauthInOneParam,
  oauthQueryOf,
  returnDestination,
  sameOriginPath,
  signedOAuthQuery,
} from './pages.js';
export { accessTokenIdentity, accessTokenUserClaims } from './access-token.js';
export { normalizeEmail } from './email.js';

export type { User } from './user.js';
export type { AccessTokenIdentity } from './access-token.js';
export type { ReturnTrust } from './pages.js';
