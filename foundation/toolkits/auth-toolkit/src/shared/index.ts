export {
  AUTH_API_PATH,
  AUTH_PAGES,
  PAGES_API_PATH,
  SHARED_PERMISSIONS,
  SHELL_BRAND_ID,
  authWorkerApiUrl,
  authWorkerIssuer,
  authWorkerJwksUrl,
  resourcePageUrl,
} from './addresses.js';
export {
  ADD_ACCOUNT,
  RETURN_TO,
  deviceHref,
  loginHref,
  returnDestination,
  sameOriginPath,
  signedOAuthQuery,
} from './pages.js';
export { accessTokenIdentity, accessTokenUserClaims } from './access-token.js';
export {
  LONGEST_PERMISSION,
  LONGEST_WORDS,
  MOST_PERMISSIONS,
  isWords,
} from './permission-limits.js';
export { normalizeEmail } from './email.js';

export type { User } from './user.js';
export type { AccessTokenIdentity } from './access-token.js';
export type { ReturnTrust } from './pages.js';
