import type { Session, User } from 'better-auth';
import { createAuthClient } from 'better-auth/client';

/** The Auth Worker as another Worker on the same Cloudflare account reaches
 * it: a service binding, as Cloudflare gives it in `env`. */
export interface AuthService {
  readonly fetch: typeof globalThis.fetch;
}

export interface VerifyPayload {
  session: Session & { readonly app: string | null };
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
  const [name, credential] =
    authorization === null
      ? (['cookie', cookie] as const)
      : (['authorization', authorization] as const);
  if (!credential) return null;

  const headers: Record<string, string> = { [name]: credential };
  for (const [header, value] of request.headers) {
    if (header.toLowerCase().startsWith('x-forwarded-')) {
      headers[header] = value;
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
        if (name === 'cookie') {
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

  const { app } = data.session as { readonly app?: string | null };
  return {
    session: { ...data.session, app: app ?? null },
    user: data.user,
    refreshedCookies,
  };
};
