import { randomUUID } from 'node:crypto';
import { auth } from '@modelcontextprotocol/client';
import type {
  OAuthClientProvider,
  OAuthDiscoveryState,
  StoredOAuthClientInformation,
  StoredOAuthTokens,
} from '@modelcontextprotocol/client';
import { kept } from './kept.ts';

export const address = process.env['PORTLESS_URL'] ?? '';

const APIS = {
  todos: process.env['TODOS_URL'] ?? '',
  notes: `${process.env['NOTES_URL'] ?? ''}/mcp`,
};

export type Api = keyof typeof APIS;

const callbackOf = (api: string) => `${address}/callback/${api}`;

export const DESCRIPTION = {
  client_id: `${address}/client.json`,
  client_name: 'Partner',
  client_uri: address,
  redirect_uris: Object.keys(APIS).map(callbackOf),
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
};

interface Kept {
  readonly client: StoredOAuthClientInformation;
  readonly tokens: StoredOAuthTokens | null;
  readonly verifier: string;
  readonly state: string | null;
  readonly discovery: OAuthDiscoveryState;
}

export const connection = (visitor: string, api: Api) => {
  const { read, save } = kept<Kept>(visitor, api);
  const serverUrl = APIS[api];
  let leaveFor: string | null = null;

  const provider: OAuthClientProvider = {
    redirectUrl: callbackOf(api),
    clientMetadataUrl: DESCRIPTION.client_id,
    clientMetadata: { ...DESCRIPTION, redirect_uris: [callbackOf(api)] },
    state: () => {
      const state = randomUUID();
      save({ state });
      return state;
    },
    clientInformation: () => read().client,
    saveClientInformation: (client) => save({ client }),
    tokens: () => read().tokens ?? undefined,
    saveTokens: (tokens) => save({ tokens }),
    saveCodeVerifier: (verifier) => save({ verifier }),
    codeVerifier: () => read().verifier ?? '',
    saveDiscoveryState: (discovery) => save({ discovery }),
    discoveryState: () => read().discovery,
    invalidateCredentials: (scope) => {
      if (scope === 'all' || scope === 'tokens') save({ tokens: null });
    },
    redirectToAuthorization: (url) => {
      leaveFor = url.href;
    },
  };

  return {
    serverUrl,
    provider,
    isConnected: () => (read().tokens ?? null) !== null,
    allowed: () => read().tokens?.scope ?? '',
    connect: async () => {
      await auth(provider, { serverUrl, forceReauthorization: true });
      return leaveFor;
    },
    finish: async (answer: URLSearchParams) => {
      const { state } = read();
      save({ state: null });
      if ((state ?? null) === null || answer.get('state') !== state)
        throw new Error('This answer belongs to no sign-in started here.');
      const refused = answer.get('error');
      if (refused !== null)
        throw new Error(answer.get('error_description') ?? refused);
      const iss = answer.get('iss');
      await auth(provider, {
        serverUrl,
        authorizationCode: answer.get('code') ?? '',
        ...(iss !== null && { iss }),
      });
    },
    renew: async () => {
      if ((await auth(provider, { serverUrl })) === 'AUTHORIZED') return;
      save({ tokens: null });
      throw new Error('Access was removed. Connect again to go on.');
    },
  };
};
