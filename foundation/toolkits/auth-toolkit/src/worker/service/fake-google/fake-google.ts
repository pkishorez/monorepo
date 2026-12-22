import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint } from 'better-auth/api';
import { generateState } from 'better-auth/oauth2';
import type { FakeGoogle } from '../shared/index.js';
import { choosePage } from './page.js';
import { FAMILIAR, personNamed, type Person } from './people.js';

const CHOOSE = '/fake/choose';
const SIGN_IN = '/fake/sign-in';
const CALLBACK = '/callback/google';
const SHOWN = 20;

const known = (person: Person | undefined): person is Person =>
  person !== undefined;

const plugin = {
  id: 'kestack-fake-google',
  init: ({ baseURL, socialProviders }) => ({
    context: {
      socialProviders: [
        {
          id: 'google',
          name: 'Google',
          accountSubject: ({ profile }) =>
            'sub' in profile ? String(profile.sub) : '',
          createAuthorizationURL: async ({ state, loginHint }) => {
            const choose = new URL(`${baseURL}${CHOOSE}`);
            choose.searchParams.set('state', state);
            if (loginHint) choose.searchParams.set('login_hint', loginHint);
            return choose;
          },
          validateAuthorizationCode: async ({ code }) =>
            personNamed(code) ? { accessToken: code } : null,
          getUserInfo: async ({ accessToken }) => {
            const person = personNamed(accessToken ?? '');
            return person
              ? {
                  user: {
                    name: person.name,
                    email: person.email,
                    emailVerified: true,
                  },
                  data: { sub: person.id },
                }
              : null;
          },
        },
        ...socialProviders.filter(({ id }) => id !== 'google'),
      ],
    },
    options: {
      databaseHooks: {
        user: {
          create: {
            before: async (user) => ({
              data: { ...user, id: personNamed(user.email)?.id ?? user.id },
            }),
          },
        },
      },
    },
  }),
  endpoints: {
    fakeChoose: createAuthEndpoint(CHOOSE, { method: 'GET' }, async (c) => {
      const { state, login_hint: hint } = c.query ?? {};
      if (typeof state !== 'string')
        throw new APIError('BAD_REQUEST', {
          message: 'Start from "Continue with Google".',
        });
      const users = await c.context.internalAdapter.listUsers(SHOWN, 0, {
        field: 'createdAt',
        direction: 'desc',
      });
      const people = new Map(
        [...FAMILIAR, ...users.map(({ email }) => email)]
          .map(personNamed)
          .filter(known)
          .map((person) => [person.id, person]),
      );
      return new Response(
        choosePage({
          callback: `${c.context.baseURL}${CALLBACK}`,
          state,
          people: [...people.values()],
          hinted: typeof hint === 'string' ? personNamed(hint) : undefined,
        }),
        {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-store',
          },
        },
      );
    }),
    fakeSignIn: createAuthEndpoint(SIGN_IN, { method: 'GET' }, async (c) => {
      const { as, return_to: given } = c.query ?? {};
      const person = typeof as === 'string' ? personNamed(as) : undefined;
      if (!person)
        throw new APIError('BAD_REQUEST', {
          message: 'Say who signs in, such as ?as=ada.',
        });
      const returnTo =
        typeof given === 'string' ? given : new URL(c.context.baseURL).origin;
      if (!c.context.isTrustedOrigin(returnTo))
        throw new APIError('FORBIDDEN', {
          message: `${returnTo} is not under this Auth Worker's domain.`,
        });
      const { state } = await generateState({
        ...c,
        body: { callbackURL: returnTo },
      });
      const callback = new URL(`${c.context.baseURL}${CALLBACK}`);
      callback.searchParams.set('state', state);
      callback.searchParams.set('code', person.key);
      throw c.redirect(callback.href);
    }),
  },
} satisfies BetterAuthPlugin;

/**
 * Stands in for Google on an Auth Worker that runs on a developer's machine:
 * `authWorker({ google: fakeGoogle() })`.
 *
 * Anyone may sign in as anyone at `kestack.test`, so nothing deployed may
 * import it. "Continue with Google" opens its page, and
 * `/api/auth/fake/sign-in?as=ada&return_to=<url>` signs in with no clicks.
 */
export const fakeGoogle = (): FakeGoogle => ({ _tag: 'FakeGoogle', plugin });
