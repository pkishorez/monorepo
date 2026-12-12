import type { Session, User } from 'better-auth';
import { createAuthClient } from 'better-auth/client';

/** The Auth Worker as another Worker on the same Cloudflare account reaches
 * it: a service binding, as Cloudflare gives it in `env`. */
export interface AuthService {
  readonly fetch: typeof globalThis.fetch;
}

export interface VerifyPayload {
  session: Session;
  user: User;
  refreshedCookies: string[];
}

export const verifySignIn = async (
  url: string,
  request: Request,
  service?: AuthService,
): Promise<VerifyPayload | null> => {
  const authorization = request.headers.get('authorization');
  const cookie = request.headers.get('cookie');
  if (!authorization && !cookie) return null;

  const headers: Record<string, string> = authorization
    ? { authorization }
    : { cookie: cookie! };
  for (const [name, value] of request.headers) {
    if (name.toLowerCase().startsWith('x-forwarded-')) {
      headers[name] = value;
    }
  }

  let refreshedCookies: string[] = [];
  const client = createAuthClient({ baseURL: url });
  const { data, error } = await client.getSession({
    fetchOptions: {
      headers,
      ...(service === undefined
        ? {}
        : {
            customFetchImpl: (input: RequestInfo | URL, init?: RequestInit) =>
              service.fetch(input, init),
          }),
      onSuccess: ({ response }) => {
        if (!authorization) {
          refreshedCookies = response.headers.getSetCookie();
        }
      },
    },
  });
  if (error) {
    throw new Error(
      `Auth Worker session check failed with status ${error.status ?? 'unknown'}`,
    );
  }
  if (!data) return null;

  return { session: data.session, user: data.user, refreshedCookies };
};
