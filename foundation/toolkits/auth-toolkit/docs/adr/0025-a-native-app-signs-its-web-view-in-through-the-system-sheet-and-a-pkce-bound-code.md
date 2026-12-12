# 25. A native app signs its web view in through the system sheet and a PKCE-bound code

Date: 2026-12-09

## Status

Accepted. Narrows [ADR 0019](./0019-browser-callers-are-same-site-and-never-hold-tokens.md): a Browser is still on the Shared Cookie Domain and holds only the cookie. Narrowed by [ADR 0026](./0026-a-native-app-that-serves-its-own-pages-is-a-device.md): a native app that serves its own pages is a Device, and redeems the code for a token.

## Context

A Capacitor app loads the live website, under the Shared Cookie Domain, in a native web view. The web view is a Browser: the Auth Worker's cookie works there, and so does every Browser call. Signing in does not. Google refuses OAuth in an embedded web view (`disallowed_useragent`), so the person has to sign in in the system's sign-in sheet (ASWebAuthenticationSession on iOS, a Custom Tab on Android). The sheet keeps its own cookies, not the web view's, so a sign-in there leaves the web view signed out.

The superseded [ADR 0017](./0017-first-party-native-apps-are-fixed-oauth-clients.md) made a native app an OAuth client holding Access Tokens. That would give page JavaScript tokens, which ADR 0019 forbids, and a second credential for every backend to accept.

## Decision

The sheet signs the person in at the Auth Worker, then hands the web view a one-time code that only that page can redeem for a cookie of its own.

1. The page makes a PKCE verifier and its S256 challenge (RFC 7636), and opens the sheet at `GET /api/auth/native/start?challenge&scheme[&provider=google]`.
2. `start` refuses a scheme the deployment does not list in `nativeSchemes`, on the Error Page; it never redirects there. It records the start, then sends the sheet to sign in: to Google with `provider`, otherwise to the Login Screen. Either way it comes back to `/api/auth/native/finish`.
3. `finish` mints a code only for a Sign-in made after its own start. The code lasts three minutes, is used once, and is stored hashed in better-auth's verification table with the User and the challenge. The sheet then goes to `<scheme>://signed-in?code=…`.
4. The page posts `{ code, verifier }` to `POST /api/auth/native/redeem`, from a trusted origin and with the cookie. The Auth Worker checks the verifier against the challenge and creates a new Sign-in for that User. It sets the cookie as a sign-in does, so the multi-session plugin adds the Account beside the web view's others. `signIn` then completes in place.

`client/browser` gets the sheet through `browser({ sheet })`, an interface the app adapts its native plugin to. The toolkit imports no native code. Without a sheet, or where it is not available, sign-in leaves the page as before.

## Considered options

- **The app as an OAuth client** (ADR 0017). Rejected: it puts tokens in page JavaScript and needs a second credential on every backend.
- **A one-time token for the sheet's own Sign-in** (better-auth's `one-time-token`). Rejected: the web view would share the sheet's Sign-in, so signing out in one would sign out the other, and the token alone would redeem it, with no proof that the page asking had started the sign-in.
- **Mint at once when the sheet is already signed in.** Rejected: an app that claims the same custom scheme could open the sheet with its own challenge and silently take whoever is signed in there (RFC 8252 §8.6). A fresh sign-in after each start puts the person in the loop.

## Consequences

- A code caught on its way to the scheme is useless without the verifier, which never leaves the page.
- An app that claims the scheme can still start a sign-in of its own, but the person has to sign in for it in the sheet. Universal Links or App Links would close that gap.
- Every native sign-in goes through Google's account chooser, even when the sheet is signed in already.
- The web view's Sign-in is a device of its own on the Home Page, named by the web view's User-Agent.
- An `admit` refusal, or any other failure in the sheet, ends on the Auth Worker's own pages. The person closes the sheet, and `signIn` fails `SignInCancelled`.
