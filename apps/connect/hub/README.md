# @kestack/connect-hub

The Hub, Connect's web app: a User's Computers, a tab per Plugin with its page in a frame, and Settings, as a Kabuki Start app on the Web Platform

## Big picture

The Hub is what a User opens at `connect.<zone>`: a Kabuki Start app on
the Web Platform that shows a User's Computers, a tab per Plugin with its
page in a frame, and Settings for the Plugin list. Its root Actor is
`src/actor-device/`; each edge it talks to (Cloud, frames, pages, the
phone, storage and the rest) is a Service in `src/services/`. It talks to
the Worker in [`@kestack/connect-cloud`](../cloud/README.md), and
[`@kestack/connect-deploy`](../deploy/README.md) builds it and serves it
from that Worker. Its words are in [CONTEXT.md](CONTEXT.md), its design in
[DESIGN.md](DESIGN.md), what iOS asks of a frame in
[docs/plugin-frame.md](docs/plugin-frame.md), and decisions in
[../docs/adr/](../docs/adr/).

The Hub reads its listing from Cloud once, follows each Computer on its Live
line, and reads the listing again only when a line shows it is out of date,
someone comes back to it or it made a change
([ADR 0058](../docs/adr/0058-a-page-hears-a-computer-on-a-live-line-instead-of-asking.md)).
The Hub's service worker keeps the shell and build assets
and never an answer from `/rpc`, `/auth`, `/c/`, `/p/` or `/computers`; it opens
every page from the kept App Shell, so the Hub opens offline. Once it has
downloaded a new build, the Hub reloads into it at once, asking nothing,
at most once per build in a tab: if the new worker never takes over, the
page keeps running and warns in the console
([ADR 0048](../docs/adr/0048-pages-reload-into-a-new-version-and-each-app-installs-on-its-own.md)).

A Plugin's page runs in an App frame. On the web the Hub reads the
Plugin's Bundle from Cloud (`/p/<plugin>/bundle.json`), checks each file
against its size and sha256, and builds one document with the entry's
styles and module scripts inlined under a Content-Security-Policy that
allows no network but this Plugin's own file links as images and media. It frames that document from a `blob:` URL with
`sandbox="allow-scripts"`, and keeps it for the tab per Version. In the
phone app the page is the Installed page instead
([ADR 0061](../docs/adr/0061-the-phone-app-installs-the-hub-and-every-plugin-page.md)).
Either way the page posts `FrameConnect` to the Hub, handing over one end
of its own `MessageChannel`, the Hub serves the Host contract on that port,
and every call, stream, file and
link the page asks for is relayed to Cloud under `/p/<plugin>/…` for that
Plugin and Account only; how a page boots is in
[docs/plugin-frame.md](docs/plugin-frame.md).
Settings → Device shows and clears only what the Hub keeps; each app clears
its own from its About screen
([ADR 0049](../docs/adr/0049-each-origin-shows-and-clears-only-what-it-keeps.md)).

Inside Connect's iOS and Android apps, the Hub is how an app's frame
reaches the phone
([ADR 0052](../docs/adr/0052-an-app-reaches-the-phone-through-the-hub.md)).
Its `Phone` service answers what a frame asks over the Phone line, only for
the frame it drew for that app and Account: taps, notifications while
Connect is in the background, and downloads, each id prefixed by the app
and Account. A link another app shares opens "Open in…" with the apps that
take links, last used first, or goes straight to the only one. In an
Android browser the same touches are short buzzes, and the rest of the
Phone line answers "no phone".

The package has three subpaths: `./client` is `CloudClient`, the Hub's calls
to Cloud as a typed client, for tests that call Cloud as the Hub does;
`./testing` is the Hub's real services for another package's tests (the
Cloud service and its relay, the frames service and its Host server, the
page builder, and the contracts they need), which `connect-dev` wires to the
real Worker and the real Plugin kit; and `./shell` is the Shell's config (`src/shell.ts`), which
[`@kestack/connect-shell`](../shell/README.md) builds the phone apps from.

## Usage

### Run it

`pnpm dev` is fake mode: the Hub in one browser tab over its Fakes,
nothing else running. The Device checks who is signed in on this browser,
then shows Sign in with Google, the Accounts still signed in here as cards
to continue as, or the Account: Computers, a tab per Plugin, and Settings.
The DevTools button's World drives the Fakes. `cloud` connects and stops
Computers, reports Statuses, holds an update, slows
writes, makes Cloud slow or unreachable, and changes an account elsewhere
(**RemoveComputer**, **RemoveApp**, **TurnAppOff**); `pages` makes Cloud slow or
unable to give a Plugin's page, and its Plugin pages are placeholders; `versions` puts out a newer build, which
the Hub reloads into by itself (**FinishDownload**), or which never takes
over (**UpdateDoesNotTake**). `accounts` is auth-toolkit's Sign-in fake
(**SignInAs**, **Cancel**, **EndSignIn**) with Connect's own controls
beside it. `network`'s **SetOnline** takes the browser offline. `storage`
measures what the Hub keeps and stands for the browser's storage.
`databases`' **LeaveData** leaves an account's Listing behind, as if it had
signed in here before.

### Play its Stories

Every moment of the Device worth seeing is a Story, in
`src/actor-device/stories/index.ts`, from the ways Connect is opened.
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
  check already sees them.
- `keeping` checks the world beside the Device: the accounts whose data is
  still here, as the `databases` fake shows it.
