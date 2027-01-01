# Security: why each rule is as it is

The rules that keep a sign-in safe, each with its reason and the file that
holds it. The [story](./story.md) says how the parts fit together, the
[decisions](./adr/) say what was weighed, and
[Auth Worker configuration](./auth-worker-configuration.md) lists every
endpoint and option.

## No page ever holds a token

A bad script in a page can take whatever the page can read. So a page reads
no token: its credential is a cookie only the browser handles
([ADR 0019](./adr/0019-browser-callers-are-same-site-and-never-hold-tokens.md)).

better-auth hands a token back in several places: `session.token` in
`get-session`, `list-sessions` and `list-device-sessions`, `token` after a
sign-in, and the bearer plugin's `set-auth-token` header.
`service/browser/no-tokens.ts` takes it out of every response that leaves the
worker. Three sets of addresses are left alone, as they issue a credential on
purpose to a program that is not a page:

- `/device/token`: a device's own token, after Device Login.
- `/oauth2/`: the tokens of another company's app.
- `/dash/`: better-auth's hosted dashboard.

What the pages read inside the worker (`BrowserReads` in
`service/browser/browser-api.ts`) and what the Pages API answers
(`service/pages/api.ts`) never carries one either: an Account is its User, and
a sign-in is named by its id.

A request with a token never gets a cookie back. better-auth renews a sign-in
by setting its cookie, whichever way the request signed itself, and a program
holding that cookie could pass for a browser. `service.ts` takes it out.

The Pages API answers only a GET from the pages' own origin: a request whose
`Sec-Fetch-Site` is `same-site` or `cross-site` gets a 403, so a sibling app
under the Shared Cookie Domain cannot read it with the browser's cookie. Every
answer is `Cache-Control: no-store`, so no browser cache or CDN keeps one
Account's data, and the Service Worker never answers or keeps `/pages/api/`,
`/api/`, `/.well-known/` or `/oauth2/`. Only the pages keep an answer, and only
Home's: it is stored in IndexedDB under `auth-pages`, so a later visit shows it
at once, and it is deleted when this browser signs out, revokes its own
sign-in, or is sent away from Home. A consent request or a device code is
held in memory only, for one visit
([ADR 0029](./adr/0029-the-pages-read-through-replica-and-are-a-pwa.md)). Where a page sends the browser next (`return_to`, after
sign-in) is worked out by the API, with `returnDestination`, never by the page.
The App Shell is the same for everyone and is served `no-cache` with
`frame-ancestors 'none'`, so no other site frames the consent or device
pages.

## Who may call which endpoint

`service/browser/callers.ts` decides this before anything else runs
([ADR 0018](./adr/0018-three-caller-kinds-four-doors.md)).

- **Only the Auth Worker's own pages may approve or revoke.** Every site under
  the Shared Cookie Domain is trusted to list, switch and sign out Accounts.
  Not more: another site's script could otherwise start a Device Login and
  approve it itself, for an Account of this browser. better-auth's own
  `/device/approve`, `/device/deny` and `/oauth2/consent` are on the list too,
  since the pages reach them only through `/device/answer` and
  `/consent/answer`.
- **A browser may not call a device's endpoints.** `/device/code` and
  `/device/token` are for programs. Page code that could call them would get a
  token. A browser is known by its `Origin` or `Sec-Fetch-Site` header, which
  a program does not send.
- **What the Home Page lists is for the worker's own pages**: `/sign-ins`,
  `/grants` and better-auth's `/list-sessions` and `/revoke-*` refuse a sibling app.
- **A change must come from a trusted origin.** Every `POST` of the worker's
  own endpoints needs one under the Shared Cookie Domain. `http` counts only
  when the worker itself runs on `http`, on a developer's computer.

## Acting as the right Account

Several Accounts share one browser, and any tab may switch.

- **The Home Page's removals name the Account they are for.** When another tab
  has switched since the lists were drawn, the worker answers
  `account_changed` and changes nothing.
- **Approving as another Account switches nothing.** The worker finds that
  Account's session in this browser's own cookies and acts with it on the
  server. Neither the token nor the switch reaches the page.
- **A device's code is looked up without claiming it.** better-auth's own
  `GET /device` gives a code to whoever is active, so the worker reads the
  record itself and claims it only on the answer, for the Account picked. A
  code that another Account of this same browser claimed is handed to the
  picked one. A code anyone else claimed stays theirs.
- **Consent goes through the whole handler**, not an in-process call: the
  provider's authorize step needs a real request. Only the signed parameters
  of the page's query are sent on.

## A native app signing in

Google refuses to sign in inside a web view, so a native app opens the
system's sign-in sheet, whose cookies are not the web view's. The sheet ends on
a one-time code that the page trades for a cookie of its own. The whole flow
is in
[ADR 0025](./adr/0025-a-native-app-signs-its-web-view-in-through-the-system-sheet-and-a-pkce-bound-code.md).
In `service/browser/native-sign-in.ts` and `client/browser/cookie-source.ts`:

- **Only the page that asked can use the code.** The page makes a secret
  (the PKCE verifier) and sends only its SHA-256 hash, the challenge. The
  secret never leaves the page, so a code caught on the way is useless.
- **The sheet always signs someone in afresh.** A code is made only for a
  sign-in newer than the sheet's start. An app that claims the same scheme
  cannot open the sheet and silently take whoever is signed in there.
- **A start lasts ten minutes and a code three.** Each is used once, and one
  wrong try spends the code.
- **The database holds only the code's hash**, so a copy of the table redeems
  nothing.
- **An unlisted scheme gets the Error Page.** The sheet is never sent to a
  scheme the deployment does not list, and a listed one is never a web one
  ([RFC 8252 §7.1](https://www.rfc-editor.org/rfc/rfc8252#section-7.1)).
- **Redeeming makes a new sign-in**, so signing out of the app leaves the
  sheet's alone, and the other Accounts here stay.
- **The plugin's redeem endpoint can only be called on the server.** It needs
  better-auth's own context to set the cookie beside the others;
  `/native/redeem` is the one way to it.
- **A Device redeems from anywhere, and gets no cookie.** A native app that
  serves its own pages is a Device
  ([ADR 0026](./adr/0026-a-native-app-that-serves-its-own-pages-is-a-device.md)).
  With `as: "device"` the redeem needs no trusted origin, because the
  verifier is the proof, and it ignores any cookie sent with it: it answers
  only the new Sign-in's token.
- **A Device's page origins get CORS on three endpoints only**:
  `/get-session`, `/sign-out` and `/native/redeem`, never with credentials.
  The cookie never reaches such a page, and nothing that reads or changes
  the cookie's Accounts answers it.

## Where a page may send you

A `return_to` is followed only to a path on the Auth Worker, or to an app
under the Shared Cookie Domain (`worker/pages/api/addresses.ts`). A browser
drops tabs and newlines inside an address and reads `\` as `/`, so
`/<tab>/evil.example` would leave the site. An address that carries any of
them is refused, not cleaned.

The brand's accent is written into a page's CSS, so `frame.tsx` drops every
character that could end the rule.

## Other companies' apps

- **They are known by a web address, and cannot register themselves**
  ([ADR 0033](./adr/0033-every-call-is-labelled-and-every-caller-listed.md)).
  The Consent Screen shows that address, as an app may call itself anything.
- **Every connection is approved by a person.** better-auth lets an app that
  was allowed once connect again without asking. `always-ask.ts` asks for
  consent each time, so a copy in someone else's hands is seen.
- **An API decides what may be asked of it.** The worker reads the permissions
  from the API's own page (`shared/third-party-apis.ts`), only for the addresses in
  `thirdPartyApis`, without following a redirect, and never takes OpenID's names
  from one. A permission of one API is refused in a request for another.
- **Reading an app's own description never follows a redirect.** The plugin
  asks for `redirect: 'error'`, which Cloudflare refuses. With `'manual'` the
  redirect comes back as the answer, and the plugin refuses anything but a 200
  (`client-metadata-fetch.ts`).
- **Nobody manages apps over the network.** better-auth has addresses where a
  signed-in person can add an app, or read and change their approvals. The
  worker needs none of them, so `browser/callers.ts` lists the few `/oauth2/`
  addresses that are open, and any other answers a 404.
- **Removing access also ends its tokens.** better-auth deletes only the
  Grant, so `browser/grants.ts` ends the tokens too, and any code that was
  approved and not yet traded for one. A token asked for while that happens is
  refused: `still-allowed.ts` looks for the approval again once it is made. An
  Access Token already given out still
  works until it expires, ten minutes at most.
- **The Consent Screen always says the app sees a name and an email address**,
  asked for or not, as every Access Token carries them.

## The app's server

In `app/server`, which asks the Auth Worker who each caller is:

1. **A cookie from a page not listed** is refused first, with a 403. Every site
   under the Shared Cookie Domain is sent the cookie, so the `Origin` has to be
   one of the Guard's `websites`. Without an `Origin`, as on a plain GET, the
   browser itself has to say the call is same-origin.
2. **An app not listed** next, with a 403, whether its Sign-in came as a token
   or as a cookie. A Sign-in from before apps were remembered names none, and
   its token is let in wherever any app is.
3. **Nobody**, with a 401.
4. **The wrong Account** next, with a 409: the cookie's Active Account is not
   the one the page named in `expect-user`. Nothing runs as the wrong person.
   A caller with a token names its Account by the token, so for it the header
   is ignored.
5. **The label**: an Access Token gets in only on a `thirdParty` call, with that
   permission, and only when the Guard's `thirdParties` lists it. A 403.
6. **The policies** last, with a 403.

Other things it keeps to:

- **A call without a label is refused before it is served.** It does not
  compile, and `serve` throws as the server starts.
- **Only a listed website may read an answer with the cookie.** Any other
  origin gets `Access-Control-Allow-Origin: *` and no credentials, which is what
  an MCP client in a browser needs.
- **A token is never followed by the cookie.** A call with an `Authorization`
  header that names nobody, an empty one included, is nobody, even when a good
  cookie came along.
- **Only the credential and the `x-forwarded-*` headers go to the Auth
  Worker.** The rest of the request is the app's own business.
- **No answer is not "nobody".** better-fetch returns an error instead of
  throwing it, so an error there counts as the Auth Worker being away: a 503,
  not a sign-out ([ADR 0002](./adr/0002-http-verification-failures-use-503.md)).
- **An Access Token is checked here, without asking**
  ([ADR 0007](./adr/0007-access-tokens-are-verified-locally-against-jwks.md)).
  A token that is not valid for this server names nobody. Only keys that can't
  be fetched count as the Auth Worker being away. better-auth and its
  core package each ship their own `APIError` class, so `access-token.ts` knows
  it by name, not by class.
  `accessTokenIdentity` only reads claims: the caller checks them first.
- **Calls that came in one request share one check per credential.** What they
  share is kept with that request and goes with it.
- **A web socket is asked about again.** An answer lasts five minutes, or until
  its Access Token expires, and is gone when the object sleeps. While it is
  asked, nothing is sent. A socket whose upgrade cannot be read back is closed. It is checked before a stream sends anything and
  after each call, so nobody signed out goes on reading. The cookie and the
  `Origin` of the upgrade are kept with the socket for that: in memory in a
  program that keeps running, in its storage in a Durable Object.
- **Refreshed cookies go back on the response**, one per name
  ([ADR 0004](./adr/0004-refreshed-cookie-relay-is-keyed-by-name.md)).

## A device's token

In `app/client/device`:

- **A token that is not kept is not left signed in.** However keeping it ends,
  in failure, in an Auth Worker that moved, or in a person stopping the
  program, the token is revoked. Writing it down can't be interrupted, so a
  token that was kept is never revoked by mistake.
- **A sign-in belongs to the Auth Worker it began at.** When the address
  changes meanwhile, the sign-in is dropped and nothing is kept. This is
  looked at again after each wait.
- **Signing in again replaces the old token**, which is revoked.
- **Signing out forgets the token even when the Auth Worker is away.** It is
  asked to revoke it for five seconds at most.

## The fake

Anyone may sign in as anyone in the fake, so it is kept away from real people
in three ways (`app/fake`):

- **Only `kestack.test` addresses.** A `.test` domain has no real mailbox and
  no Google account. A fake token is believed only for one, and its User is
  made again from the address, so a token naming a real person's id names
  nobody.
- **A production build that carries it fails.** Every fake's warning holds the
  word `kestack-fake`, and the Web Platform's `noFake` looks for it.
- **No real door brings it in.** `authz/tests/tree-shaking.test.ts` bundles
  each door and looks.

## What the Auth Worker remembers, and for how long

- The Cookie Cache vouches for a sign-in for five minutes without a look at
  the database, so one ended elsewhere may last that long.
- Changing the worker's `secret` signs everyone out.
- The worker limits no one's rate. Put that in front of it.
- The JWT plugin's own `/token` address is closed, so a sign-in cannot make
  itself an Access Token.
