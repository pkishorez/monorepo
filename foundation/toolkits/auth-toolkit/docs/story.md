# The story of Auth Toolkit

Auth Toolkit has one job: people sign in once, and every app knows who they
are. No app handles a password, and no web page ever sees the secret that
proves who someone is.

## The two halves

One small website does all the signing in. It is called the Auth Worker. It
sends you to Google, remembers that you are signed in, and answers one question
for everyone else: "who is this?"

The other half is what an app adds. The app's pages send you to the Auth
Worker to sign in. The app's own server asks the Auth Worker about each call
it gets.

```text
worker                 the sign-in website
  pages                what each page does, the data it needs, and their router
    api                the pages' calls to the service, and their addresses
  views                how each page looks
    approving          the two pages that ask "may this app act as you?"
    shared             the buttons, the header and the column every page has
  service              the rules of signing in
    identity           Google, and how long a sign-in lasts
    browser            what pages may ask, and who may ask it
    authorization-server  lets other companies' apps ask for access
    database           where sign-ins are stored
    shared             the settings, checked once
app                    what an app adds
  authz                writes "only signed-in people may call this"
  guard                the pieces that rule is built from
  server               checks each call on the app's server
    callers            the websites and apps an API lets in
    verification       finds out who is calling
    guard-layer        lets the call through, or refuses it
    front              answers the browser's questions about other websites
    rpc, http-api, mcp one way to serve for each kind of call
    contract           what those agree on
  client               signs people in
    accounts           who is signed in, switching, signing out
    browser            for websites
    device             for command-line tools, TVs and phones
  fake                 pretend sign-in, for tests and demos
shared                 the addresses and small helpers both halves use
google-button          the "Sign in with Google" button
```

## One sign-in, from click to answer

Hybrid is one of the apps here. You press "Sign in".

1. `client/browser` sends you to the Auth Worker's login page, and says where
   to bring you back to.
2. You press "Continue with Google" there. Google asks who you are, and tells
   the Auth Worker.
3. `service` checks you are allowed in, writes a sign-in to the `database`,
   and gives your browser a cookie. A cookie is a short note a website leaves
   in your browser, and the browser hands it back with each later visit. This
   one works for every app on the same domain, and no page can read it.
4. You are back in Hybrid. `client/accounts` asks the Auth Worker who is
   signed in, and shows your name.
5. Hybrid calls its own server. The browser sends the cookie along by itself.
6. `server/verification` passes the cookie to the Auth Worker and asks "who is
   this?" The answer is your id, email and name.
7. Hybrid's server answers you.

An app that writes its calls with `authz` gets step 6 for free: `guard-layer`
does it before the app's code runs, and refuses the call when the answer is
nobody.

## Cookies for websites, tokens for devices

A browser keeps the cookie for you. A command-line tool has no browser, so it
needs something it can keep itself: a token, a long secret text.

The tool shows a code and opens the Auth Worker's device page. You check the
code, pick an account and press "Approve". The tool then gets a token of its
own, and sends it with each call. `client/device` does this.

The app's server treats both the same. A website's page never sees a token, so
a bad script in a page has nothing to steal.

Another company's app, such as Claude, gets neither. It asks you for access on
the consent page, and gets a token that works only for what you allowed.

Why each rule is as it is, is in [security.md](./security.md). What was weighed
is in the [decisions](./adr/): the
[three kinds of caller](./adr/0018-three-caller-kinds-four-doors.md),
[pages never hold tokens](./adr/0019-browser-callers-are-same-site-and-never-hold-tokens.md)
and [devices](./adr/0010-device-login-is-a-first-party-session.md).

## The doors and the exception

A part uses only the parts below it. `shared` and `contract` are open to the
parts beside them, as in every package. Three things do not fit that, and each
is named in [monoverse.json](../monoverse.json).

Two parts are used from beside, so each is a door:

- **app/guard**: `authz` writes the rule with it, `client` signs calls for it,
  and `server` and `fake` check them.
- **app/client/accounts**: `browser` and `device` keep who is signed in the
  same way. They differ only in where the sign-in is kept.

One part reaches into others, as an exception:

- **fake uses client and server**: it runs the real code of both, with only
  the sign-in website replaced. So a test tries what an app really ships.

`worker/views` needs no door. It is not closed off as a part of its own: it is
the top of the sign-in website, and uses `pages` and `google-button` below it.
`pages` is closed, so it can never use a view. The website also never uses
`app`, and [monoverse.json](../monoverse.json) refuses it: the two are put on
the internet apart, and meet only there.

## Where a change goes

Before a change, read what the code itself can't say:
[security.md](./security.md) for what keeps a sign-in safe, and
[behaviour.md](./behaviour.md) for the rest.

| A change like this                               | goes here                              |
| ------------------------------------------------ | -------------------------------------- |
| Sign in with something besides Google            | `worker/service/identity`              |
| A page may ask the service something new         | `worker/service/browser`               |
| The login page says something else               | `worker/views`                         |
| The device page does something new               | `worker/pages`                         |
| A new column in the database                     | `worker/service/database` ([how][mig]) |
| A new setting for the Auth Worker                | `worker/service/shared`                |
| A new kind of rule on a call                     | `app/guard`, then `app/authz`          |
| The app's server asks "who is this?" another way | `app/server/verification`              |
| A refused call answers something else            | `app/server/guard-layer`               |
| An API is served over something new              | `app/server`, a door of its own        |
| Another kind of app of your own                  | `worker/service/shared/apps.ts`        |
| Switching accounts behaves differently           | `app/client/accounts`                  |
| A website remembers more about who was signed in | `app/client/browser`                   |
| A command-line tool shows its code another way   | `app/client/device`                    |
| A test needs a new pretend person                | `app/fake`                             |
| The Auth Worker's pages or API move to a new URL | `shared`                               |

[mig]: ./migrations.md
