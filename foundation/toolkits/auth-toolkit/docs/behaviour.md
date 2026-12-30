# Behaviour worth knowing before you change it

Why some of the code does what it does, where the code alone can't say. The
reasons that are about safety are in [security.md](./security.md), and how the
pages look is in [design.md](./design.md).

## Who is signed in (`app/client/accounts`)

The engine keeps one state for an app: checking, signed in or signed out. It
gets its answers from a Source: the Auth Worker, a device's own store, or the
fake's table. Every action answers who is signed in after it.

**One change at a time.** Checks, actions and what another tab says wait for
each other, so an old answer never lands over a newer one. A sign-in is the
exception, as a person may take minutes over it. It runs alone, and its answer
is dropped when anything else landed meanwhile.

**A switch shows at once and counts once confirmed**
([ADR 0021](./adr/0021-an-account-switch-under-way-is-state.md)). A newer
switch replaces the one before: one not sent yet is never sent, and still
succeeds. What another tab says during a switch may be older or newer than the
switch's answer, so it is not believed: once the switch is done, the engine
checks.

**What is remembered for next time.** An answer with someone signed in is
always kept. "Nobody" is kept only after a sign-out asked here, or as the
answer to the first check. Any other "nobody" may be an Auth Worker that is
restarting, so the last person stays remembered, and the next start shows them
while it checks. An answer is kept before it is shown, so whoever sees it can
rely on it.

**Checks asked together are one check.** A call made while the state is still
checking acts as the Account last seen here. With none remembered, it waits.

**Tabs.** A tab checks again when it becomes visible, and tells the others of
each change. Where there is no document or no `BroadcastChannel`, that part is
skipped.

## Signing a call (`app/client/accounts/signing.ts`)

The Layer signs each call itself, so an app's transport needs no options.

- A refused call checks who is signed in, as this app's idea of it is stale.
- A call nobody can sign is never sent. Effect's HttpApi has no typed way for a
  client to refuse, so the call is answered on the spot with the 401 the server
  would give.
- Signing and checking run with what the Layer was built with, not with the
  caller's, so the Auth Worker is reached the same way whoever calls.

## A website (`app/client/browser`)

- With `provider`, the page asks the Auth Worker where Google is and leaves for
  it, as the Login Screen's button does. Otherwise it leaves for the Login
  Screen. A failure lands there too, with its reason.
- At the Account limit, a sign-in with `provider` is refused before Google is
  asked, since the Auth Worker would refuse it after.
- The page is leaving, so `signIn` never completes. With a sheet it does, in
  place.
- A cache that fails is a cache that missed: a warning, never an error.

## A device (`app/client/device`)

- Nothing is asked on start. The stored Accounts are trusted until a check or a
  refused call.
- A check drops only Accounts it asked about. One that signed in meanwhile
  stays.
- A refusal reaches the caller at once, and the check runs beside it, for five
  seconds at most.
- A store that fails is a defect: a device cannot work without its own.
- The code is shown before the first poll and put away when the login ends. The
  poll already keeps the pace it was given, so an answer of `slow_down` only
  waits.
- In a terminal, reading single keys swallows Ctrl-C, so `show.ts` passes it
  on. Node's modules load only when they are needed, so a device without Node
  can import this.

## The rules on a call (`app/guard`, `app/authz`)

- The nearest rule wins: one on a call over one on its group
  ([ADR 0001](./adr/0001-rpc-authorization-inherits-by-specificity.md)).
- A policy goes after the label. It passes its check along in `Policies`, and
  the label's middleware runs them once it knows who calls, so a policy never
  looks up the caller itself.
- `Authz.public` provides no `User`, so a handler that reads one there does not
  compile.
- Every Guard is made with `/*#__PURE__*/`, so an app ships only what it uses.

## The fake (`app/fake`)

- It runs the real client over a pretend Auth Worker. A sign-in waits on the
  page until a control answers it, and a newer one ends it with nobody.
- `EndSignIn` ends the Active Account's sign-in as one that expired does: the
  others stay, none is active, and the app sees it at its next check.
- The same address is always the same person, as the id comes from it.
- The token's `local.` and the id's prefix never change. They are kept on
  devices, and `foundation/toolkits/ai-toolkit` copies the token's.

## The pages (`worker/pages`)

**Nothing read is kept for later.** Every page's data is some Account's, and
nothing tells a page that another tab switched. So Back reads again, for
whoever is active now, and never shows a copy kept for the Account before. The
pages are small and read inside the worker, so this lands before the Router
would show a wait.

**A page shown again checks itself.** It compares who is signed in with the
Accounts it was drawn with, and loads again when they differ. One still loading
is checked once it arrives, since it may have been read for the Account before.

**An answer is for what it was asked about.** A removal that lands after a
switch hides nothing of the new Account's. An approval is for the code it
answered, so a move to another code asks again.

**A switch is one move**, timed as the Router times any other:

1. Chosen: the Auth Worker is asked, and the page stays as it is.
2. Shown: after 150ms the page dims, and the Account picked shows a spinner.
3. Confirmed: the page loads for the new Account, and what is shown stays until
   it arrives.
4. Landed: once shown, it stays shown for 300ms at least, so it never flashes.

A switch that fails changes nothing, and says so in a toast.

**A Login, a code and a consent request are read on every visit.** Each can
change or run out at any moment.

**The signed query is carried whole.** A consent request is the page's entire
query, so the Login Screen takes all of it along and comes back to the same
request.

**A page names its own move by hand once.** `withCode` in `device.ts` writes
the place `router.Device` would give. The router is made from the pages, so a
page cannot use it. A test compares the two.

**What a failure says is in one file**, `pages/api/words.ts`.

**Coming back from Google with the Back button** shows a page the browser had
put aside, as it was when it left. `views/document.tsx` loads it again.

**The Theme is set before React runs**, by a script in the page's head, so
nothing flashes. React is told to expect the changed root
(`suppressHydrationWarning`).

**A page still loading wears the brand of the page before it**, which the last
Frame drawn leaves in `views/shared/root.ts`. The not-found page reads who is
signed in there too. Opened directly it can't know, so it offers the Login
Screen, which sends on someone already signed in.

## The service (`worker/service`)

- `AuthApi` and `NativeAuthApi` are the parts of better-auth used here, typed by
  hand: its options are put together as the worker starts, so its own types
  can't follow them.
- Signing out the Active Account picks the next one itself, so the answer can
  name it. better-auth's own sign-out needs an Active Account. With none, the
  sign-in is simply ended.
- A code typed by a person is tried as typed, then upper-cased with its dashes
  and spaces gone, as better-auth does.
- A device names itself `<app>/<version> (<hostname>)`. A browser's name starts
  the same way, but goes on after the bracket, which is how `sign-in-name.ts`
  tells them apart.

## The database (`worker/service/database`)

- The tests' `memory()` runs the very `.sql` files a deployment does.
- `auth.generate.ts` is a made-up Auth Worker with every plugin the toolkit
  has, so the tables are the same whatever a deployment turns on
  ([ADR 0008](./adr/0008-the-migration-recipe-is-role-independent.md)). Its
  values are thrown away. The generator has no tables, so the worker gives it
  no resources to write.

## Building (`vite.app.config.ts`, `scripts/bundle-app.mts`)

1. Vite builds the pages into `dist/worker`: the browser's files in `client`,
   and the server in `ssr` as one file, made small since Cloudflare limits a
   Worker's size.
2. `bundle-app.mts` puts the browser's files inside a module, and pairs the
   server with the worker. So a deployment has no assets to bind.

`build:pages` makes only the module of pages, from source, and leaves it as it is when
nothing in it changed. The fake Auth Worker and the samples' run on it.

The second step fails when the server calls `createRequire`. Cloudflare has no
`import.meta.url`, so that would break every request. It happens when an
older-style package is bundled beside something it must `require`. List that
package as a dependency of this one, and it stays outside the bundle.

Inside this monorepo, `apps/auth` runs the pages from `src` instead. Its Vite
uses `pages()` from `worker/vite.ts`, which reads every workspace package from
source under `vite dev`, so nothing is built first. `worker.ts` is what the
door means there, and it names `virtual.d.ts` itself, as a deployment
type-checks that file too. Kabuki Start is typed against its own copy of Vite,
which is why `vite.ts` casts where the two meet.
