# Auth Worker configuration

What each `authWorker` option does, and the behaviour a deployment inherits
whether or not it sets anything. Vocabulary follows
[`CONTEXT.md`](../CONTEXT.md).

```ts
import { App, authWorker, d1 } from '@kestack/auth-toolkit/worker';

const { handler } = authWorker({
  url: 'https://auth.example.com',
  secret: env.AUTH_SECRET,
  database: d1(env.DB),
  cookieDomain: '.example.com',
  brand: { name: 'Example', logo: 'https://example.com/logo.svg' },
  signIn: {
    google: { clientId: env.GOOGLE_ID, clientSecret: env.GOOGLE_SECRET },
  },
  apps: {
    'acme-cli': App.Cli({ name: 'Acme CLI' }),
    'acme-phone': App.Native({
      name: 'Acme',
      scheme: 'app.example.acme',
      origins: ['capacitor://localhost', 'https://localhost'],
    }),
  },
  thirdPartyApis: ['https://mcp.example.com/mcp'],
});
```

## Options

| Option               | Effect                                                                                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `url`                | The Auth Worker's own public URL. Its host must be under `cookieDomain`.                                                                                                                                  |
| `secret`             | The better-auth secret. Rotating it signs every User out.                                                                                                                                                 |
| `database`           | The Primary Database: `d1(env.DB)` in production, `memory()` from `@kestack/auth-toolkit/worker/memory` in tests. Sessions and verification records live here.                                            |
| `cookieDomain`       | Required. The Shared Cookie Domain, for example `.example.com`. The session cookie is scoped to it, and it is the only trust rule: any origin under it is trusted, no other origin is. See "Trust" below. |
| `brand`              | What the pages show: `name` ("Sign in to {name}"), an optional `logo` URL (also the favicon), and an optional `accent`, one CSS colour for the primary button and the focus ring.                         |
| `signIn.google`      | Google OAuth client id and secret. Google is the only identity provider; `fakeGoogle()` stands in for it on a developer's machine.                                                                        |
| `signIn.admit`       | The User Admission Policy: `(user: { email, name }) => boolean`, sync or async. See below.                                                                                                                |
| `signIn.maxAccounts` | Accounts one browser may hold. Defaults to 5. Must be a positive integer.                                                                                                                                 |
| `apps`               | Your own apps that are not websites, by id: `App.Cli` or `App.Native`. No other program can sign in. See "Your own apps".                                                                                 |
| `thirdPartyApis`     | The addresses of the APIs someone else's app may ask for. Turns on the Authorization Server Role; absent or empty, it is off. See below.                                                                  |
| `dashApiKey`         | Connects the Worker to better-auth's hosted dashboard. Absent or blank leaves it off.                                                                                                                     |

`authWorker` throws at startup on a missing `secret` or `brand.name`, a `url`
that is not absolute or not under `cookieDomain`, a `cookieDomain` that is
not a bare domain, a bad `signIn.maxAccounts`, a `thirdPartyApis` address that is
not a URL, an app id with anything but lowercase letters, digits, `.`, `_` and
`-`, an app without a name, a scheme that is not a custom one (`http`, `https`,
`javascript`, `data`, `file` and `blob` are refused) or that two apps share, or
an app's origin that is not a bare one such as `capacitor://localhost`.

It returns `{ auth, handler }`: the better-auth instance, for server-side
calls, and the fetch handler that serves `/api/auth/*`, the pages, and their
assets.

## Always on

- **Admin plugin.** Lets the hosted dashboard persist and enforce bans. It does not expose the Admin client API and does not bootstrap Administrators.
- **Rate limiting is disabled.** better-auth's built-in rate limiter is off. Put rate limiting in front of the Worker if you need it.
- **Accounts.** better-auth's `multiSession` plugin runs on every deployment, capped at `signIn.maxAccounts`.
- **Device Login.** The `deviceAuthorization` and `bearer` plugins run on every deployment. A Device's token is a Sign-in sent as a bearer, not an Access Token. A Device should send a User-Agent of `<app>/<version> (<hostname>)` so the Home Page can name it "<app> on <hostname>". See "Your own apps".
- **Cookie Cache.** Fixed at five minutes. See "Revocation lag".
- **Pages.** The handler serves `/`, `/login`, `/device`, `/consent` and `/error` from the prebuilt Kabuki pages app with embedded assets; no assets binding and no build step in the consumer. Any other path draws a not-found page with a 404. Without `thirdPartyApis` nothing sends a User to `/consent`, and its endpoints answer 404. With them the handler also serves `/.well-known/*`.
- **No tokens to pages.** No response a browser can get carries a Sign-in token: `token` fields are removed from better-auth's JSON (`get-session`, `list-sessions`, `multi-session/list-device-sessions`, `multi-session/set-active`, sign-in answers) and the bearer plugin's `set-auth-token` header is dropped. The exceptions issue a credential on purpose to a program that is not a page: `/device/token` (Device Login), `/oauth2/*` (OAuth Clients) and `/dash/*` (the hosted dashboard). See [ADR 0019](./adr/0019-browser-callers-are-same-site-and-never-hold-tokens.md).

## Trust

`cookieDomain` decides trust. An origin is trusted when its host is the
domain itself or any subdomain of it, at any depth, over `https`; `http` is
trusted only when the Worker's own `url` is `http` (local development). The
opaque origin `null` never is. The same rule drives:

- the credentialed CORS headers on `/api/auth/*` (an untrusted preflight gets 403);
- better-auth's origin and redirect checks (`trustedOrigins` is derived, not configured);
- the Worker's own state-changing endpoints below, which refuse a `POST` whose `Origin` is missing or untrusted.

A web app on another site is not served. There is no `trustedOrigins`.

## User Admission Policy

`signIn.admit` runs when an identity registers, links an account, or starts a fresh
Google sign-in. Return `true` to admit; anything else refuses with
"This account cannot sign in here." A thrown error fails closed. The policy
does not re-evaluate existing Sign-ins; ban an already-admitted User instead.

## Revocation lag

The Cookie Cache lets the Auth Worker confirm a Sign-in from the cookie
alone for up to five minutes. A revoked Sign-in can therefore keep working
in another browser until its cache expires. A cache miss reads the Primary
Database. There is no secondary storage; see
[ADR 0005](./adr/0005-auth-state-uses-only-the-primary-database.md).

## Your own apps

- Device Login gives a code only to an id in `apps` that is an `App.Cli`, sent as `client_id`. An `App.Native` is known by the `scheme` its Sign-in Sheet returns to, and sends no id.
- The id is kept on the Sign-in, where the program cannot change it, and a Guard lets in only the ids it lists. So an id never changes once people use the app.
- A Sign-in made before `apps` existed has none, and a Guard that lists any app lets it in.
- A program can claim another's id, as nothing inside a CLI is secret. The person approving only what they started is the check.

## Authorization Server Role

`thirdPartyApis` lists addresses, each exactly the `address` of a Guard with
`thirdParties`. The API says the rest itself.

- The Worker reads each API's name, permissions and words from its `/.well-known/oauth-protected-resource`, and keeps them five minutes, with a copy in the Primary Database for when the API is away. Following a redirect, a page of another address, or one it cannot read, is refused.
- OpenID's `openid`, `profile`, `email` and `offline_access` are always offered, with words of the Worker's own.
- An OAuth Client is known by the web address of a document about it (Client ID Metadata Documents) and in no other way. See [ADR 0033](./adr/0033-every-call-is-labelled-and-every-caller-listed.md).
- The Consent Screen is shown every time, also to an app already allowed, so a second copy of it never gets in unseen.
- Refresh tokens turn over on every use. Presenting a spent one revokes every refresh and Access Token that client holds for that User. Removing a Grant revokes them too; an Access Token already issued still lives until it expires.
- Access Tokens are JWTs bound to one API and carry the User's `email` and `name`. APIs verify them locally against the Worker's JWKS. They last ten minutes. See [ADR 0007](./adr/0007-access-tokens-are-verified-locally-against-jwks.md).
- The JWT plugin's `/api/auth/token` route is disabled (404), so a Sign-in cannot mint a JWT for itself.
- The schema always contains the OAuth tables, so turning the role on needs no migration. See [ADR 0008](./adr/0008-the-migration-recipe-is-role-independent.md).

## The Worker's own endpoints

Below `/api/auth`, for the Worker's pages and for a First-Party web app's
`Accounts`. All take and return JSON, are keyed by userId or Sign-in id, and
never return a token. Every `POST` needs a trusted `Origin` and
`content-type: application/json`. Failures answer
`{ error, message }` with a 4xx status.

| Endpoint                       | Does                                                                                                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /accounts`                | This browser's Accounts and the Active Account.                                                                                                          |
| `POST /accounts/switch`        | Account Switch to `userId`.                                                                                                                              |
| `POST /accounts/sign-out`      | Signs `userId` out of this browser; when it was active, the next Account becomes active.                                                                 |
| `GET /sign-ins`                | The Active Account's Sign-ins, named ("Chrome on macOS", "acme-cli on laptop"), this browser's marked.                                                   |
| `POST /sign-ins/revoke`        | Ends one of the Active Account's Sign-ins by `id`. This browser's own is the same as `/accounts/sign-out`.                                               |
| `POST /sign-ins/revoke-others` | Ends every Sign-in of the Active Account except this browser's.                                                                                          |
| `GET /grants`                  | The Active Account's Grants, with the OAuth Client and each connection it holds: its API, its Scopes in words, its note. Empty without `thirdPartyApis`. |
| `POST /grants/revoke`          | Removes one Grant by `id`.                                                                                                                               |
| `POST /sign-ins/note`          | Writes the Active Account's note on one of its Sign-ins, or takes it away when empty.                                                                    |
| `POST /grants/note`            | The same for one connection of a Third-Party app.                                                                                                        |
| `GET /device/request`          | What a Device Login code asks for, read without claiming it.                                                                                             |
| `POST /device/answer`          | Approves or denies a code as the Approving Account `userId`, with an optional `note`.                                                                    |
| `GET /consent/request`         | What an authorization asks for, from the Consent Screen's signed query.                                                                                  |
| `POST /consent/answer`         | Grants or refuses it as the Approving Account `userId`, with the `scopes` left ticked and an optional `note`; answers the URL to send the browser to.    |

The Approving Account endpoints act as an Account other than the Active
Account without switching: the Worker picks that User's session out of this
browser's multi-session cookies and calls better-auth with it as a bearer,
on the server. `userId` must be signed in on this browser.

Who may call: the Accounts endpoints are open to every trusted origin, for a
First-Party app's `Accounts`. The rest of the `POST`s (revoking Sign-ins and
Grants, notes, both answers), `GET /sign-ins`, `GET /grants` and better-auth's
own `/list-sessions`, `/revoke-*`, `/device/approve`, `/device/deny` and `/oauth2/consent`
take only the Worker's own origin (403 otherwise). better-auth's addresses for
managing OAuth Clients and consents are closed (404). `/device/code` and `/device/token` refuse any browser (a
request with `Origin` or `Sec-Fetch-Site`): a Device calls them from a
program.

The Home Page's revokes also send `userId`, the Account the page shows. When
the Active Account is someone else by then (another tab switched), they
answer 409 `account_changed` and change nothing.

better-auth claims a Device Login code for the first signed-in viewer of its
own `GET /device`, so the Device Screen reads a code with
`/device/request` and claims it only at `/device/answer`, for the chosen
Account. A code another Account of this same browser claimed is handed to
the chosen one; a code claimed by anyone else stays theirs (403).

## Native sign-in

A native app that shows the site in a web view is a Browser, but Google
refuses to sign in inside a web view. With the app in `apps` as `App.Native`, it signs in
in the system's sign-in sheet and hands the web view a one-time code bound to
a PKCE challenge. `browser({ sheet })` does the page's side. See
[ADR 0025](./adr/0025-a-native-app-signs-its-web-view-in-through-the-system-sheet-and-a-pkce-bound-code.md).

A native app that serves its own pages, such as at `capacitor://localhost`,
is a Device: no cookie reaches those pages. It redeems the same code with
`as: "device"` for a Sign-in token it keeps, and `device({ sheet })` does its
side. List its pages' `origins` in its `App.Native` so they may call the Auth
Worker. See [ADR 0026](./adr/0026-a-native-app-that-serves-its-own-pages-is-a-device.md).

| Endpoint                                  | Does                                                                                                                                                                                                                                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /native/start`                       | Opened in the sheet with `challenge` (S256, 43 characters), `scheme` and an optional `provider=google`. Sends it to sign in, to Google or the Login Screen, and back to `/native/finish`. An unlisted scheme gets the Error Page.                                                   |
| `GET /native/finish`                      | Once someone has signed in in the sheet since its start, sends the sheet to `<scheme>://signed-in?code=…`. The code lasts three minutes and works once.                                                                                                                             |
| `POST /native/redeem`                     | `{ code, verifier }` from a trusted origin. Makes a new Sign-in for that User in this browser's cookie, beside its other Accounts, and answers `{ active }`. A wrong verifier, a used code or an old one gets 400 `invalid_code`.                                                   |
| `POST /native/redeem` with `as: "device"` | `{ code, verifier, as: "device", name? }` from anywhere: the verifier is the proof. Makes a new Sign-in for that User, sets no cookie, and answers `{ token }`, a Device's Sign-in token. `name`, as `app/version (host)`, is how the Home Page names it; otherwise its User-Agent. |

- The sheet always signs someone in afresh: an app that claims the same scheme cannot take whoever is already signed in there without the person seeing it.
- The web view's Sign-in is its own. Signing out there leaves the sheet's.
- Codes are stored hashed in the verification table, so a database read gives nothing that redeems.
- An origin of an `App.Native` gets CORS, without credentials and allowing `authorization`, `content-type` and `expect-user`, only on `/get-session`, `/sign-out` and `/native/redeem`. Nothing else answers it.

## Consumer Backend behaviour worth knowing

- A request with an `Authorization` header is treated as a bearer: an Access Token where the backend accepts them, otherwise a Device's Sign-in, checked with the Auth Worker. A Browser call carries the cookie and never a bearer.
- Server-Side Verification forwards only the `authorization` or `cookie` header plus `x-forwarded-*` headers, server to server. An error status from the Auth Worker is an Authentication Verification Failure, surfaced as `Unavailable` (503), not an absent Sign-in. See [ADR 0002](./adr/0002-http-verification-failures-use-503.md).
- Refreshed cookies come back as separate `Set-Cookie` values. Append each one as its own header; do not join them. See [ADR 0004](./adr/0004-refreshed-cookie-relay-is-keyed-by-name.md).
