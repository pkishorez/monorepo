import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { Authz } from '@kestack/auth-toolkit';
import { Guard } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/http-api';
import { MeApi } from './contract.ts';

const handlers = HttpApiBuilder.group(MeApi, 'me', (handlers) =>
  handlers.handle('whoami', () =>
    Effect.map(Authz.User, ({ user }) => ({
      name: user.name,
      email: user.email,
    })),
  ),
);

interface Where {
  readonly authUrl: string;
  readonly siteUrl: string;
  readonly origin: string;
}

const made = new Map<string, (request: Request) => Promise<Response>>();

export const me = ({ authUrl, siteUrl, origin }: Where) => {
  const key = [authUrl, siteUrl, origin].join(' ');
  const known = made.get(key);
  if (known !== undefined) return known;
  const answer = serve(
    Guard.make({
      name: 'Hybrid',
      authWorker: authUrl,
      address: origin,
      callers: {
        websites: siteUrl === '' ? [] : [new URL(siteUrl).origin],
        apps: ['hybrid-app'],
        thirdParties: 'none',
      },
    }),
    MeApi,
    handlers,
  );
  made.set(key, answer);
  return answer;
};
