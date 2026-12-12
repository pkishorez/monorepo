import type { ClientMetadataResourceFetch } from '@better-auth/oauth-provider';

export const workerClientMetadataFetch: ClientMetadataResourceFetch = (
  input,
  init,
) => fetch(input, { ...init, redirect: 'manual' });
