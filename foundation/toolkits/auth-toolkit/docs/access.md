# Who may call what

Why it is so is in
[ADR 0033](./adr/0033-every-call-is-labelled-and-every-caller-listed.md), and
each security rule with its reason in [security.md](./security.md).

## The idea

A person signs in once. Every app is known. Every API says who it lets in.
Whatever is not listed is refused.

| Who says it                 | The question                               |
| --------------------------- | ------------------------------------------ |
| **The label**, on a call    | Which kind of caller may this be open to?  |
| **The Guard**, on an API    | Which websites and apps may call this API? |
| **The policy**, on a call   | Which people may make this call?           |
| **The Auth Worker**         | Is this an app, or an API, we know?        |
| **The person**, on a screen | Do I allow this app?                       |

All that apply must say yes. None of them can widen what another allows.

| Caller                 | Credential                              | Removed            |
| ---------------------- | --------------------------------------- | ------------------ |
| Your website           | The Auth Worker's cookie                | Browser by browser |
| Your CLI or native app | A Sign-in token that remembers its app  | Device by device   |
| Someone else's app     | An Access Token for one API, 10 minutes | The whole app      |

## The API

### The contract: `@kestack/auth-toolkit`

```ts
export const Can = Authz.Permissions({
  Todos: { read: 'See your todos', write: 'Add and change todos' },
});

export class AdminOnly extends Authz.Policy<AdminOnly>()('AdminOnly', {
  reason: 'Admins only',
}) {}

const TodosCalls = RpcGroup.make(
  Rpc.make('Get', { success: Todos }).pipe(Authz.thirdParty(Can.Todos.read)),
  Rpc.make('Add', { payload: NewTodo }).pipe(Authz.thirdParty(Can.Todos.write)),
  Rpc.make('RemoveAll').pipe(Authz.ownApps, AdminOnly.check),
).prefix('Todos.');

export const TodosServer = RpcGroup.make(
  Rpc.make('About', { success: About }).pipe(Authz.public),
).merge(TodosCalls);
```

| Label                              | Nobody signed in | Your apps | Someone else's app   |
| ---------------------------------- | ---------------- | --------- | -------------------- |
| `Authz.public`                     | Yes              | Yes       | Yes                  |
| `Authz.ownApps`                    | No               | Yes       | Never                |
| `Authz.thirdParty(Can.Todos.read)` | No               | Yes       | With that permission |

- Every call has a label, or the server does not compile. A label on a group
  is for each of its calls, and a call's own label wins. `Authz.public` goes on
  a single call only.
- An HttpApi endpoint takes the same labels. An MCP tool takes only
  `Authz.thirdParty`, written around it: `Authz.thirdParty(Can.Todos.read)(Tool.make(…))`.
- A policy adds to the label and never replaces it. The contract holds its name
  and its reason; the server gives the check with `AdminOnly.layer(...)`.
- A check that needs the data goes in the handler, and fails with
  `Authz.Errors.Forbidden`.
- `Authz.User` is who called: the person, and the app they used.

### The backend: `@kestack/auth-toolkit/server`

```ts
import { Guard } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';

const guard = Guard.make({
  name: 'Todos',
  authWorker: env.AUTH_URL,
  address: env.TODOS_URL,
  callers: {
    websites: [env.SITE_URL],
    apps: ['todos-cli', 'todos-phone'],
    thirdParties: Can,
  },
});

export default { fetch: serve(guard, TodosServer, Handlers) };
```

A WebSocket takes the same Guard, group and handlers. The app's side is
rpc-toolkit's websocket `client` for both.

```ts
// A program that keeps running: a route for its HttpRouter
import { serve } from '@kestack/auth-toolkit/server/rpc/websocket/long-running';

HttpRouter.serve(serve(guard, TodosServer, Handlers, { path: '/live' }));
```

```ts
// A Durable Object: the callbacks it returns
import { serve } from '@kestack/auth-toolkit/server/rpc/websocket/durable-object';

TodosObject.make(Effect.succeed(serve(guard, TodosServer, Handlers)));
```

- All of `callers` is required. `'none'` says nobody, in words.
- `websites` takes exact origins and patterns such as
  `https://*.example.com`, which trust every site under them. `*` alone is
  refused. With `[]`, only pages the API serves itself may call.
- `thirdParties` is the one switch that opens an API. With `'none'`, a
  `thirdParty` call is as closed as an `ownApps` one.

| `serve` from                          | Serves                                                  |
| ------------------------------------- | ------------------------------------------------------- |
| `server/rpc/http`                     | RPC over HTTP                                           |
| `server/rpc/websocket/long-running`   | RPC over a WebSocket, from a program that keeps running |
| `server/rpc/websocket/durable-object` | RPC over a WebSocket, from a Durable Object that sleeps |
| `server/http-api`                     | An Effect HttpApi                                       |
| `server/mcp`                          | MCP tools; `serveTools` when they are only known then   |

Each is a door of its own, so a Worker bundles only the server it runs. In fake
mode and in tests, `fakeGuard({ callers })` takes the place of `Guard.make`.

### The client: `client/browser` and `client/device`

`browser(...)` or `device(...)` signs every call that has a label. The app's
code asks `Accounts` who is signed in, and is the same for both.

### The Auth Worker: `@kestack/auth-toolkit/worker`

```ts
authWorker({
  url,
  secret,
  database,
  brand,
  cookieDomain,
  signIn: { google, admit, maxAccounts },
  apps: {
    'todos-cli': App.Cli({ name: 'Todos CLI' }),
    'todos-phone': App.Native({
      name: 'Todos',
      scheme: 'app.example.todos',
      origins: MOBILE_ORIGINS,
    }),
  },
  thirdPartyApis: [TODOS_URL],
});
```

Every option is in
[Auth Worker configuration](./auth-worker-configuration.md).

## End to end

### A website

1. The person signs in at the Auth Worker, which sets one cookie for every site
   under `cookieDomain`. Page code cannot read it.
2. The website calls the API. The browser adds the cookie and the page's
   `Origin`.
3. The Guard refuses a cookie from a website it does not list, and one whose
   Sign-in belongs to an app it does not list. A call with a
   cookie and no `Origin` passes only when the browser says it is same-origin.
4. It asks the Auth Worker who the cookie is, checks the label and the policy,
   and runs the handler.

### A CLI

1. `todos login` asks for a code as `todos-cli`. An app that is not in `apps`
   gets none.
2. The person opens the link, compares the code, may write a note, and
   approves.
3. The CLI gets a Sign-in token. The Auth Worker keeps `todos-cli` on that
   Sign-in, where the CLI cannot change it.
4. Each call carries the token. The Guard learns the person and the app from
   the Auth Worker, and refuses an app it does not list.

A program can still say it is `todos-cli`. No secret inside a CLI prevents
that, so the person approving only what they started is the real check.

### A phone or desktop app

As a CLI, but signing in through the system's Sign-in Sheet. The sheet returns
to the app by its `scheme`, and the scheme says which app it is, so the app
names nothing.

A Sign-in from before apps were known has none recorded. A Guard that lists any
app still lets it in, so nobody was signed out.

### Someone else's app, over an API or MCP

1. It calls the API and gets a 401 that points at the API's page,
   `/.well-known/oauth-protected-resource`. The Guard serves it from `name`,
   `address` and the permissions of `thirdParties`.
2. It goes to the Auth Worker, naming itself by the web address of a document
   about it. There is no other registration.
3. The Auth Worker refuses an API that is not in `thirdPartyApis`. For one that is,
   it reads the page for the permissions and their words, and keeps a copy for
   when the API is down.
4. The person sees the app, its web address, the API and a tick box per
   permission, and that the app will see their name and email address. This
   screen is always shown, also to a second copy of an app
   already allowed.
5. The app gets a token for this person, this API and what was ticked. The API
   checks it by itself.
6. An `ownApps` call refuses it always. An MCP tool it has no permission for is
   not in the list it gets.

RPC over HTTP does not point at the page: its answers carry the refusal inside,
always with a 200. An app that starts from nothing needs an HttpApi or MCP.

### A WebSocket

1. The browser opens it with the cookie and the page's `Origin`, which are kept
   with the socket. A Device sends its token with each call instead.
2. Labels and policies are checked on each call, as over HTTP. The cookie and
   the website are too, so a socket from a website not listed opens but gets no
   answer except from a `public` call.
3. Who it is is asked again when the answer is five minutes old, when an Access
   Token expires, and after a Durable Object slept, before anything is sent. Signed
   out closes the socket with 4001. The client opens a new one by itself.
4. A socket goes on as the Account it was opened with, which is still signed in
   on this browser. After a switch, the first call for the new Account closes it
   with 4001, and the new one carries the new cookie.

### Changing permissions

| Change                    | What happens                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Add one                   | Nobody has it until they approve it                                                     |
| Reword one                | The new words are shown from then on                                                    |
| Delete one                | No call takes it, and new tokens come without it                                        |
| Rename one                | A delete and an add: people are asked again                                             |
| Move a call under another | Apps with that one get the call, and nobody is asked. Never widen a permission: add one |

### The Home Page

```
THIS BROWSER
  Chrome on macOS                              using it now
YOUR APPS AND BROWSERS
  Connect on Ada-MacBook   "Work laptop"       2 hours ago          ›
THIRD-PARTY APPS
  Linear        linear.app                     1 connection         ›
```

- A row opens a drawer, a dialog on a desktop. One of your apps is signed out by
  itself there.
- A third-party app shows each connection: its API, what it may do, its note and
  when it was allowed. Its one action removes the whole app.
- The list comes from the tokens an app holds, not from its approval, because
  Better Auth keeps one approval per app and a second API replaces the first.
- A note is only for the person. It is written on the approval screen or later
  in a dialog, and goes with the Sign-in or the app.

## Not here yet

- **Rate limiting.** The Auth Worker limits no one's rate.
- **Taking away one permission, or one connection.** Better Auth can do neither,
  so removing is for the whole app.
- **API keys.**
