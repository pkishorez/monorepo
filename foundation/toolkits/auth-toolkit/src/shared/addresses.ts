export const AUTH_API_PATH = '/api/auth';

/** Where the Auth Worker's pages read what they show, as JSON. */
export const PAGES_API_PATH = '/pages/api';

export const SHELL_BRAND_ID = 'auth-brand';

export const AUTH_PAGES = {
  login: '/login',
  consent: '/consent',
  device: '/device',
  error: '/error',
} as const;

export const authWorkerApiUrl = (authWorkerUrl: string, path = ''): string =>
  `${authWorkerUrl.replace(/\/$/, '')}${AUTH_API_PATH}${path}`;

export const authWorkerIssuer = (authWorkerUrl: string): string =>
  authWorkerApiUrl(authWorkerUrl);

export const authWorkerJwksUrl = (authWorkerUrl: string): string =>
  authWorkerApiUrl(authWorkerUrl, '/jwks');

export const SHARED_PERMISSIONS = 'kestack_permissions';

const RESOURCE_PAGE = '/.well-known/oauth-protected-resource';

export const resourcePageUrl = (apiAddress: string): string => {
  const { origin, pathname } = new URL(apiAddress);
  return `${origin}${RESOURCE_PAGE}${pathname.replace(/\/$/, '')}`;
};
