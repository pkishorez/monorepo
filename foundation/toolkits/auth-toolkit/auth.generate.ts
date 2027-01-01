import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { authorizationServerOptions } from './src/worker/service/authorization-server/index.ts';
import { identityOptions } from './src/worker/service/identity/index.ts';
import {
  NO_THIRD_PARTY_APIS,
  resolveApps,
} from './src/worker/service/shared/index.ts';

const identity = identityOptions({
  google: {
    clientId: 'auth-generate-fixture-client-id',
    clientSecret: 'auth-generate-fixture-client-secret',
  },
  apps: resolveApps(),
});
const authorizationServer = authorizationServerOptions(NO_THIRD_PARTY_APIS);

export const auth = betterAuth({
  database: drizzleAdapter(drizzle.mock(), { provider: 'sqlite' }),
  ...identity,
  plugins: [
    ...(identity.plugins ?? []),
    ...(authorizationServer.plugins ?? []),
  ],
  baseURL: 'http://localhost:3000',
  secret: 'auth-generate-fixture-secret-auth-generate-fixture',
});
