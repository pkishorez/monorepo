# The story of Kabuki Start's example app

This app has one job: be the app you copy. It shows everything a Kabuki Start
app can do, in as little code as it takes.

## The parts

```text
pages                what each page does, its URL, and the router
  replica            the Replica page
    accounts         whose Pocket is shown
    pocket           one Account's wallets: its buttons and its lists
      device         the wallets kept on this device: syncing and writing
  shared/metadata    the title and description of each page
client               how each page looks
  views              one per page
    shared           the layout, the theme, the devtools
apis                 three small servers, and how a browser calls them
  hello-http         says hello over plain web requests
  hello-rpc          says hello over calls
  pocket             keeps wallets
    shared/records   what a wallet and an entry are
    shared/calls     what a browser may ask
    client           asks, from the browser
    access           keeps each caller to their own records
    ledger           the rules of money
      storage        the database table
  shared/access      who may call what
server               loads a page's data
infra                puts the app and its servers on Cloudflare
```

## How they work together

You open a URL. The router in `pages` knows which page it names, and what data
that page needs. `server` loads that data. The page's View, in `client/views`,
draws it, first on the server and then in your browser. From there the browser
carries on: it runs the same page, and asks `server` only for new data.

So the server and the browser both start from `pages`. A page says what it
does, and never how it looks. Its View is in another folder because a View
links to other pages through the router, and the router is made from every
page. In one folder, the two would import each other in a circle.

Start reads two files, which [vite.config.ts](../vite.config.ts) names:

- `client/app.tsx` is the app: the router, the first View, the HTML around it,
  and the services that a page asks for in the browser.
- `server/loaders.server.ts` has one function for each page with data, called
  its Loader. A page without data has none.

`apis` holds three servers of their own, each at its own URL. `hello-http` and
`hello-rpc` do the same thing in two ways, so you can compare them. Each has a
public call, one for anyone signed in and one for the owner alone. `pocket`
keeps wallets in a database, and the Replica page keeps a copy on your device,
so it opens and changes at once.

A server here is two sides that share a list of calls (`calls.ts`, or
`shared/calls` in `pocket`). `worker.server.ts` answers them. The file beside
it calls them from the browser.

`infra` gives each server its URL and hands those URLs to the app.

## The doors and the exception

A part uses only the parts below it, and a `shared` folder beside it. Two parts
are used from beside, so each is a door, named in
[monoverse.json](../monoverse.json):

- **pages**: `server` loads the data of the pages, and `client` draws them.
- **apis**: a page calls a server, and its View shows where the server is. The
  door has only what a browser may have. No server is behind it: a
  `worker.server.ts` is never exported, and Start refuses to send a file named
  `.server.ts` to a browser.

One import is let through, as an exception:

- **infra uses pocket's storage**: it creates the table that `pocket` keeps its
  records in. The table cannot go through the `apis` door, because the browser
  imports that door.

## Where a change goes

| A change like this               | goes here                                                                 |
| -------------------------------- | ------------------------------------------------------------------------- |
| A new page                       | `pages`, a View in `client/views`, and its data in `server` if it has any |
| A page says something different  | its file in `client/views`                                                |
| A link in the header             | `client/views/shared`                                                     |
| What a page loads                | its file in `pages`, then `server`                                        |
| Who may make the authorized call | `apis/shared/access`                                                      |
| A new call to a server           | its calls, then its `worker.server.ts` and its client                     |
| A wallet or an entry keeps more  | `apis/pocket/shared/records`, as a new version                            |
| A rule about money               | `apis/pocket/ledger`                                                      |
| How often wallets sync           | `pages/replica/pocket/device`                                             |
| The app needs a new service      | `client/app.tsx`                                                          |
| A new server, or a new URL       | `infra`                                                                   |

## What the code cannot say

### Pages

- **One URL names one page at each level.** That is why the three Render Modes
  sit inside each other: `/`, `/dynamic`, `/dynamic/client`. Alone, `/` is all
  static, so a build draws it once for everyone. Its data stays the build's
  until the next deploy, even when a dynamic layer is inside it.
- **An item's Loader waits a second on purpose**, so a preload has something to
  save. Its data stays fresh for 30 seconds. A return before that loads
  nothing. `client/views/preload-link.tsx` repeats that time, so change both.
- **A preload link watches the real requests** with the browser's Resource
  Timing, so "Ready" means the data arrived. If you hover two links at once,
  each could take the other's answer. That is good enough for an example.
- **APIs and Replica have no Loader.** Who is signed in is something only the
  browser knows. The server draws them "checking", and the browser carries on.
- **While an account switch shows, the APIs page is dimmed and still.** Its
  answers belong to the Account before. They start over once the Account
  changes.

### The app

- **A build runs `client/app.tsx` too**, to draw the static pages. There is no
  browser then, and nobody has said where the Auth Worker is. So anything that
  opens a database in the browser, or reads that URL, waits inside an
  `Effect.sync` until the app runs.
- **The Accounts last seen are kept in the browser, without their tokens.** The
  header can show your picture while the Auth Worker confirms it.
- **The root page binds the Pocket Replica once, for the whole app.** When you
  leave the Replica page it keeps syncing for 8 seconds, and another page that
  reads it meanwhile finds it running.
- **The theme is never drawn by the server**, since a static page is the same
  for everyone. A small script reads it from a cookie before the first paint.
  On kishore.app the cookie belongs to the whole domain. A second cookie of the
  same name for this site alone would sit beside it, and a choice would be read
  back from the wrong one.
- **The devtools load the first time you open them**, so they cost a visitor
  nothing.

### The servers

- **The browser learns where a server is from a `VITE_*` value.** `infra` sets
  it, and Vite writes it into the browser's code, in dev and in a deploy.
- **The site and its servers are different origins that share a cookie.** So
  each server lets the site's origin, and only that one, call it with the
  cookie. The RPC servers answer only `POST`, so they answer the browser's
  first question, a CORS preflight, by hand.
- **Nothing a browser sends says whose records it wants.** The Guard finds the
  caller. A page of results starts after a record that the browser sends back,
  and that record names a person, so `access` puts the caller's name in first.
- **A Pocket call names the Account it is for.** You may switch Accounts while
  it is on its way. auth-toolkit signs every call as the Account active at that
  moment, so the call carries its own Account in a header apart, and `client`
  puts it back as `expect-user` last. The server then refuses it instead of
  writing to the wrong Pocket.
- **The browser makes the ids of what it writes.** A write sent twice finds
  what the first one did, and answers that.
- **A wallet never goes below zero.** The ledger checks before it writes, and
  again as the write commits. If another write came between, it starts over.
  Deleting one side of a transfer deletes both.
- **Entries are indexed by Account, not by wallet.** To find one wallet's
  entries, the ledger reads the Account's until it has a page of them.
- **`storage/pocket-table.snapshot.json` is a promise to the rows already
  stored.** `vitest -u` accepts only changes that can still read them. A
  breaking one needs a person to name it. The Pocket server is deployed only
  after its table has passed the same check.
- **A Worker has no file system**, but Effect's HttpApi asks for one, so
  `hello-http` gives it an empty one.
