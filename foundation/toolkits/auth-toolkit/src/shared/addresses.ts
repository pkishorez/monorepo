export const AUTH_API_PATH = '/api/auth';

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
