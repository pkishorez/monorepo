# @kestack/connect-cloud

Cloud on one Cloudflare Worker: the Hub, the Hub's API and the Heartbeat on connect.<zone>, and every Plugin's door on <plugin>-plugin.<zone>, which forwards each call, signed, through the Tunnel of the User's Computer

## Big picture

Cloud is the part of Connect that lives in the cloud: one Worker,
`src/worker/`, the only box that knows each Computer's Tunnel
([ADR 0041](../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)). The CLI
([`@kestack/connect`](../cli/README.md)) sends it a Heartbeat with its
Tunnel URL, Key, its kind, and each Plugin's Status, Version, title and
reach, and is answered with
the Plugins it runs, each with its Source and a Credential. The Hub, a
Kabuki Start app on the Web Platform in `src/hub/`, shows a User's
Computers, a tab per Plugin with its page in a frame, and Settings for
the Plugin list.

Every Plugin has a door, `<plugin>-plugin[-<stage>].<zone>`, served by the
same Worker. It serves the Plugin's shell, its UI from the online Computer
with the newest Version, `/connect/computers` (the account and its
Computers, and `ui`, the Version it serves the UI of; the older
`/computers` stays for published Plugins), the Tidy page at
`/connect/tidy`, an App manifest at `/connect/manifest.webmanifest` with
icons it draws itself from the Plugin's name, and `/c/<computer>/<rest>`, which it
signs with that Computer's Key and streams through its Tunnel, only for the
signed-in User, from the Plugin's own origin, to a Computer of theirs with
the Plugin on. Cloud keeps no Plugin files and imports no Plugin's code.

The worker has three parts: `api/` (the Hub's calls at `/rpc/app` and the
Heartbeat at `/rpc/heartbeat`), `door/`, and `db/`, a std-toolkit table on
D1 of Computers and each User's Plugin list. The contracts live in
[`@kestack/connect-protocol`](../protocol/README.md), which the CLI shares.
Words are in [CONTEXT.md](CONTEXT.md), the Hub's design in
[DESIGN.md](DESIGN.md), what iOS asks of a frame in
[docs/plugin-frame.md](docs/plugin-frame.md), decisions in
[../docs/adr/](../docs/adr/).

The Hub reads its listing from Cloud once, follows each Computer on its Live
line, and reads the listing again only when a line shows it is out of date,
someone comes back to it or it made a change
([ADR 0058](../docs/adr/0058-a-page-hears-a-computer-on-a-live-line-instead-of-asking.md)).
On a deployed stage the Worker asks the Auth Worker who is calling over a
service binding. The Hub's service worker keeps the shell and build assets
and never an answer from `/rpc`, `/auth`, `/c/` or `/computers`; it opens
every page from the kept App Shell, so the Hub opens offline. Once it has
downloaded a new build, the Hub reloads into it at once, asking nothing,
at most once per build in a tab: if the new worker never takes over, the
page keeps running and warns in the console
([ADR 0048](../docs/adr/0048-pages-reload-into-a-new-version-and-each-app-installs-on-its-own.md)).

A Plugin's page keeps its own code: `ui.mjs` and `ui.css` of one Version, as
one entry in its origin's Cache API, and runs them from there, so it opens
at once, offline too, and never mixes two Versions. The Hub frames it out of
sight at `/#keep` to have the code kept before the app is opened
([ADR 0055](../docs/adr/0055-an-app-keeps-its-own-code-and-the-hub-has-it-kept-before-it-is-opened.md)).
The door's service worker keeps only the page and its assets, and serves them
when the network fails or the door answers 5xx. Any navigation it cannot
fetch opens the kept page; only `/` is kept as the page. It never handles
`/connect/*`. Inside the iOS app, which allows three service workers in all,
WebKit's HTTP cache keeps the page instead.

A Plugin's page reloads itself when its door serves the UI of another
Version: the shell compares the Version of the code it runs
(`x-connect-version`) with the `ui` its kit tells it from
`/connect/computers`, fetches the new UI files and reloads,
once per Version in a tab and never offline. Each app installs on its own
from its own address, standalone, and signs in through the door's usual
redirect. The shell marks the page's root with the Version it loaded and
how its update stands, for the kit's About. Settings → Device shows
and clears only what the Hub keeps; each app clears its own from its About
screen
([ADR 0049](../docs/adr/0049-each-origin-shows-and-clears-only-what-it-keeps.md)).

Inside Connect's iOS and Android apps, the Hub is how an app's frame
reaches the phone
([ADR 0052](../docs/adr/0052-an-app-reaches-the-phone-through-the-hub.md)).
Its `Phone` service answers what a frame asks over the Phone line, only for
the frame it drew for that app and Account: taps, notifications while
Connect is in the background, and downloads, each id prefixed by the app
and Account. The door signs File links for the phone's downloader, at
`POST /connect/link` and `GET|HEAD /connect/file/<token>`. A link another
app shares opens "Open in…" with the apps that take links, last used
first, or goes straight to the only one. Choosing a tab ticks and turning
an app on or off taps; nothing taps on scroll or load. In an
Android browser the same touches are short buzzes, and the rest of the
Phone line answers "no phone".

The package has two subpaths: `./server` is `serveOver` and `serve` for a
host, and `./client` is `CloudClient`, the Hub's calls as the Hub makes
them.

## Usage

### Run it

`pnpm dev` is fake mode: the Hub in one browser tab over its Fakes,
nothing else running. The Device checks who is signed in on this browser,
then shows Sign in with Google, the Accounts still signed in here as cards
to continue as, or the Account: Computers, a tab per Plugin, and Settings.
The DevTools button's World drives the Fakes. `cloud` connects and stops
Computers, reports Statuses, holds an update, slows
writes, makes Cloud slow or unreachable, and changes an account elsewhere
(**RemoveComputer**, **RemoveApp**, **TurnAppOff**); `pages` makes a Plugin
door slow or missing and records where the Hub sent you back to, and its
Plugin pages are placeholders; `doors` records the Plans the Hub sends each
Plugin door, says an account opened a door before (**OpenedBefore**), and
makes the doors stop answering (**SetDoors**); `versions` puts out a newer
build, which the Hub reloads into by itself (**FinishDownload**), or which
never takes over (**UpdateDoesNotTake**). `accounts` is auth-toolkit's
Sign-in fake (**SignInAs**, **Cancel**, **EndSignIn**) with Connect's own
controls beside it: **SignInInAnotherTab**, **EndSignInOf**, **ShowTab**
and **SetAuthWorker**, which makes the sign-in service slow or
unreachable. `network`'s **SetOnline** takes the browser offline. `storage` measures what
the Hub keeps and stands for the browser's storage: **SetBrowser** makes it
grant, refuse or not offer persistent storage, and **SetClearing** makes
"Clear Connect's data" fail. Who is
signed in here, who signed in last, and each account's Listing (its
Computers, its apps and the tab it last left open) are kept in IndexedDB
across reloads, under `connect-fake`, apart from the real Hub's `connect`.
Offline, the Hub shows the last Listing it kept. Every database the app
keeps is listed once, on the `Databases` Service, and the Device deletes
every account's Listing once that account is no longer signed in here,
then tells each Plugin door that account opened to forget it. `databases`'
**LeaveData** leaves an account's Listing behind, as if it had signed in
here before.

Every moment of the Device worth seeing is a Story, in
`src/hub/actor-device/stories/index.ts`, from the ways Connect is opened.
The richest is "Opens Connect already signed in, with three Computers,
one of them offline".
DevTools' Stories panel plays one with a click, an agent plays one with
`kabuki_play`, and `pnpm test` plays them all. Each play builds the fake
world anew, so nothing a reload kept comes back.

```ts
story('Opens Connect already signed in while the sign-in service is slow, with data Grace left here', {
  steps: [inAnotherTab(ada), leaveData(grace), authWorker('slow')],
  expect: keeping([ada, grace], signedIn(ada, [], { verified: false })),
  next: [
    story('the sign-in service answers', {
      steps: [authWorker('answering')],
      expect: keeping([ada], signedIn(ada)),
    }),
  ],
}),
```

- An opening's steps are controls, run before the Hub starts, so its first
  check already sees them: here the Hub shows Ada's account, not yet
  verified, until the sign-in service answers.
- `keeping` checks the world beside the Device: the accounts whose data is
  still here, as the `databases` fake shows it. Grace's Listing stays while
  nothing is confirmed, and goes once the sign-in service answers; Ada's
  stays, as she is still signed in.
- The `accounts` fake starts auth-toolkit's client when the Hub first asks
  who is signed in, and only once the sign-in service answers.

`pnpm dev:real` runs the Worker on this machine under `alchemy dev`, at the
URL `portless get connect.kishore` prints for this branch, with a local D1
and the dev Auth at `auth.kishore.computer`, which must be running.
`pnpm -F connect-dev dev:real` starts it with a real CLI beside it.

### Test it

`pnpm test` runs Cloud over an in-memory SQLite database, through real RPC
clients as the CLI and the Hub call it, with auth-toolkit's fake Guard for
the RPCs, a cookie lookup for the door, and a fake Tunnel that records
every forward.

```ts
const serve = serveOver({
  guard: fakeGuard.rpc({ as: user?.principal ?? null }),
  whoIs: async (request) =>
    known.get(request.headers.get('cookie') ?? '') ?? null,
  authInfo: { url: 'https://auth.test' },
  origins: ORIGINS,
  driver,
  stage: options.stage ?? null,
  fetch: tunnel,
  now: () => now,
  minCli: MIN_CLI,
});
```

- `serveOver` answers `/auth`, `/rpc/heartbeat`, `/rpc/app` and every
  Plugin door as one `(request, hub?) => Promise<Response>`.
- A new User's Plugin list is empty; `signInWithTodos` adds todos first.
- `fetch` reaches the Tunnels. The door tests check each forward with
  `verifyForward`, and that no cookie goes or comes back.
- The table must be set up first; a Worker's is set up at deploy.

### Deploy it

`pnpm deploy` runs `alchemy.run.ts`: the Worker at `connect.kishore.app`
and its D1 database `connect-cloud-<stage>`. On `prod` it also routes
`*-plugin.<zone>/*` to the Worker, with a wildcard DNS record; any other
stage routes `*-plugin-<stage>.<zone>/*`, so every Plugin a User adds
there has a door, such as `todos-plugin-pr165.<zone>`. A route's wildcard
may only lead the host, which is why the stage follows `-plugin`.

- Cloud has no Plugin registry: the deploy reads nothing from `../plugins/`,
  and every Plugin is one a User added
  ([ADR 0046](../docs/adr/0046-no-plugin-registry-yet-a-user-adds-every-plugin.md)).
  Each stored row keeps an `official` field, always `false` for now, for the
  official `bot`.
- The Minimum CLI comes from `minCli` in the connect package's
  `package.json`, when it names one. One newer than that package's version
  fails a `prod` deploy; any other stage warns and answers every CLI until
  it is released.
- Destroy the old `ConnectPages` stack, its route and DNS record, before
  the first deploy of this Worker.
