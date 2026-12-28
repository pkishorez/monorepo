import { Effect } from 'effect';
import { AuthWorkerUnavailable, SignInCancelled } from './accounts.js';
import { authWorkerApiUrl } from '../../../shared/index.js';

/**
 * The system's sign-in sheet (ASWebAuthenticationSession, Custom Tabs), for a
 * native app whose web view Google refuses to sign in.
 *
 * The app adapts its native plugin to this; the toolkit needs no native code.
 */
export interface SignInSheet {
  /** The scheme the app is opened with when sign-in ends, such as
   * `app.example.notes`; the Auth Worker must list it as an `App.Native`'s. */
  readonly scheme: string;
  /** Whether a sheet can be opened here: false in a plain browser, where
   * sign-in goes on as it would without one. */
  readonly available: Effect.Effect<boolean>;
  /**
   * Opens `url` in the sheet and succeeds with the URL it ended on, which
   * starts with `<scheme>://`.
   *
   * Fails `'Cancelled'` when the person closes it, `'Failed'` for anything
   * else.
   */
  readonly open: (
    url: string,
    scheme: string,
  ) => Effect.Effect<string, 'Cancelled' | 'Failed'>;
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const pkce = Effect.promise(async () => {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  );
  return { verifier, challenge: base64url(new Uint8Array(digest)) };
});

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
