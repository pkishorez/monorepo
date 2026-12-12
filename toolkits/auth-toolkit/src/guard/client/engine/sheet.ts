import { Effect } from 'effect';
import {
  AuthWorkerUnavailable,
  SignInCancelled,
  type SignInSheet,
} from '../accounts/index.js';
import { authWorkerApiUrl } from '../../../contract/index.js';

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** A PKCE pair (RFC 7636, S256): the verifier stays in this page, the
 * challenge goes to the sheet. */
const pkce = Effect.promise(async () => {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  );
  return { verifier, challenge: base64url(new Uint8Array(digest)) };
});

/** Signs in through the sheet and succeeds with the single-use code it
 * ended on and the PKCE verifier that redeems it. A Browser redeems it for
 * a cookie, a Device for a token of its own. */
export const codeFromSheet = (
  url: string,
  { scheme, open }: SignInSheet,
  provider: 'google' | undefined,
) =>
  Effect.gen(function* () {
    const { verifier, challenge } = yield* pkce;
    const start = new URL(authWorkerApiUrl(url, '/native/start'));
    start.searchParams.set('challenge', challenge);
    start.searchParams.set('scheme', scheme);
    if (provider) start.searchParams.set('provider', provider);
    const ended = yield* open(start.href, scheme).pipe(
      Effect.mapError((reason) =>
        reason === 'Cancelled'
          ? new SignInCancelled()
          : new AuthWorkerUnavailable({ url, kind: 'unreachable' }),
      ),
    );
    const code = ended.startsWith(`${scheme}://`)
      ? new URL(ended).searchParams.get('code')
      : null;
    if (!code)
      return yield* new AuthWorkerUnavailable({ url, kind: 'unreadable' });
    return { code, verifier };
  });
