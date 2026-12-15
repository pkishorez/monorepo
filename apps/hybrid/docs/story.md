# The story of Hybrid

Hybrid has one job: prove that one website can also be an app. The same pages
run in a browser, on Android, on iOS and on a desktop, and each feature uses
the best that device can do.

## The parts

```text
app.tsx              the app: its pages, its Document and the services it runs on
pages                what each page does; routes.ts its URL, title and description
  self-test          checks every feature on a real device
  shared             what several pages use
    records          what the pages remember of a download, a job or a timer
client               how each page looks
  views              one per page, and each joined to its URL
    shared           the sidebar, the cards, the theme, the devtools
      docs           the help text of each feature
api                  a small server to test against, and how a browser calls it
  files              makes up files to download
  outbox             counts what a sync sent
  reports            keeps the self-test's results
  whoami             a small page that says who you are
infra                puts the app and its server on Cloudflare
```

Outside `src`, `shell.config.ts` describes the Android, iOS and desktop apps,
and `plugins/` holds the three features that only one of them has.

## How they work together

A page asks for a service, such as `BackgroundDownload`, and never asks where it
runs. `app.tsx` gives it the service, and the service picks the code that
does the work: a browser's, or the app's own. The page watches what changes and
its View draws it.

`api` is there to be tested against. It makes a file of any size, and the same
bytes every time, so a download can be checked. It refuses a sync as often as
you ask, so a retry can be seen. `self-test` runs every feature against it and
sends the result back to it.

A page's Actor and its View are in two folders. The Routes are written apart
from both, in `pages/routes.ts`; `client/views/views.tsx` joins each View to its
Route with `Router.mount`, and `app.tsx` starts what that gives.

Every page is drawn at the build, from `static.server.ts`, so its HTML shows
before any code loads. It shows only what is the same for every visitor: what
depends on the account or the device draws as not known yet, and fills in once
the page's Actors run in the browser. The site is its built files alone, with no
Worker in front: a path with no page is answered with `404.html`. The Service
Worker answers every visit after the first with the App Shell, which draws the
sidebar, and the header and page as Skeletons, until the app starts.

## The doors and the exception

A part uses only the parts below it, and a `shared` folder beside it. Two parts
are used from beside, so each is a door, named in
[monoverse.json](../monoverse.json):

- **pages**: `client` draws their Actors and links to their Routes.
- **api**: the pages call the server. The door has only the client; the server's
  entry, `worker.server.ts`, is never exported.

One import is let through, as an exception:

- **the sidebar's layout uses `shell.config.ts`**: every page says when the
  installed app is too old. The tools that build the apps read the same file
  at the root of the package, so it cannot move.

## Where a change goes

| A change like this                    | goes here                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| A new page for a feature              | `pages` and its Route in `pages/routes.ts`, its View in `client/views`, its icon and group in `client/views/shared` |
| The help text of a feature            | `client/views/shared/docs`                                                                                          |
| What works on which device            | the table in `client/views/shared/docs/docs.ts`                                                                     |
| A page remembers more of a download   | `pages/shared/records`                                                                                              |
| A new check on a real device          | `pages/self-test/suite.ts`                                                                                          |
| A feature's service                   | the plugin, in `platform/shell/plugins/`                                                                            |
| The app uses one more plugin          | `package.json` and `app.tsx`                                                                                        |
| The test server answers something new | `api`                                                                                                               |
| An installed app must update          | `shell.config.ts`                                                                                                   |
| A new URL                             | `infra`                                                                                                             |

## What the code cannot say

### The app

- **A build runs `app.tsx` too**, to draw the App Shell and every page, and
  there is no browser then. The two background services are made only once the app runs.
- **Google refuses to sign in inside an app's web view.** In a shell, sign-in
  goes through the system's own sheet and comes back on the shell's id.
- **The theme is kept in a cookie on the site's whole domain**, so every app
  there shares it. With nothing kept, it is dark.
- **What the app draws itself turns dark with the theme**, through Tailwind's
  `dark:` variant, which reads `data-ui-theme` on `<html>`: the status colors
  in `styles.css` use it too, never a `dark` class.
- **On Android the status and navigation bars follow the theme too.** Android
  reads a color only as a packed number, never as `oklch()`, so the page draws
  one pixel and reads it back.
- **A raised card is a thin ring with a soft shadow.** In a dark theme a shadow
  cannot be seen, so the ring is all there is.

### The pages

- **The `records` copy the services' own types.** Those are plain types, and
  what a page remembers must be a Schema.
- **The Sync page asks the server every two seconds** what it received, while
  the page is open. A key delivered more than once is a duplicate that was
  caught.
- **The self-test asks again and again instead of listening.** So a check sees
  the state it needs, whether the page, the service worker or the system moved
  it there. It also keeps flushing while it waits, so a pause between tries
  never makes a check slow. Ids are made from the run's, so two runs never meet.
- **A script can read the self-test** from `data-self-test` on the page: `idle`,
  `running`, `passed` or `failed`. A reload during a run starts it over.

### The server

- **Any origin may call it**, because the calls also come from service workers
  and from the apps themselves.
- **A Worker drops a `content-length` set by hand** on a stream, and sends the
  file in chunks of no known size. `FixedLengthStream` keeps the length. Android
  needs it to carry on with a download, and every device needs it to show how
  much is left.
- **Each byte of a file is worked out from its place alone**, so any part of any
  file is the same every time, and nothing is stored.
- **The server makes its two tables on first use**, so there is nothing to
  migrate.
- **`whoami` is on the server's own origin on purpose.** The Auth page shows it
  in a frame, and it knows who you are from the shared cookie alone.
- **The tests cover only the files.** Syncs and reports need a real database,
  and `whoami` needs the Auth Worker. The self-test checks them after a deploy.

### Running it

- **The service worker runs in dev too**, because it is half of what this app
  shows.
- **The server has one name in dev for every checkout**, without the branch in
  front, as the `dev` script sets it.
- **`vite.config.ts` lets in the host names** that Portless and its Tailscale
  share pass on.
