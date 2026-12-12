# The story of RPC Toolkit

RPC Toolkit has one job: let an app call its server as if calling a function,
however the two are connected. Calling a function that runs somewhere else is
named a remote procedure call, or RPC. You write `api.Search()`, and the answer
comes back from the server.

## The parts

```text
rpc                  what every call needs: middleware and onExit
  middleware         rules on a call, such as "must be signed in"
  transport          the ways a call can travel
    http             web requests
    websocket        an open connection to a server on Cloudflare
      client         the app's side; reconnects
      server         the server's side, inside a Durable Object
        contract     says what the server needs from its host
        stream-store remembers open connections while the server sleeps
    message-port     between two windows
    in-process       both sides in one program
    on-exit          tells how a call ended
  version-gap        says which side is too old
http-api             the same rules for plain web addresses, without RPC
alchemy              puts the websocket server on Cloudflare
```

## How they work together

The app and the server share a list of calls. `middleware` adds rules to that
list. The server checks them, and the app may add what the server asks for,
such as a sign-in. `http-api` does the same for a server that offers plain web
addresses. The two look alike and share no code, so each can change alone
([why](./adr/0002-rpc-and-http-are-siblings-not-one-core.md)).

The app then picks one `transport`. Each one holds both sides, so they always
agree on how a call is written. Moving to another changes how the two connect,
not the calls.

`on-exit` tells you how a call ended, just before the app sees the answer.
`auth-toolkit` uses it: when the server refuses a call, the app checks its
sign-in again.

`version-gap` is for two sides of different ages. A page left open since
yesterday meets a newer server, and a call fails. It says which side is too
old, so the app can load its newest version or wait for the server's.

### Where the websocket server runs

The `websocket` server runs only inside a Cloudflare Durable Object: a small
program with its own storage. It sleeps to save money while its connections
stay open, and wakes when a message comes. `stream-store` is how it remembers,
on waking, who was connected and what each was still listening to.

A server that runs elsewhere uses another way. Connect's plugin servers, on a
person's own computer, use the one that comes with Effect, the library this
package is built on.

`alchemy` puts the `websocket` server on Cloudflare. It is named after the
tool it uses.

Why each way to travel works as it does is in
[transports.md](./transports.md).

## The door and the exception

A part uses only the parts below it, and a `contract` beside it, which is open
to the parts around it. Two things do not fit that, and each is named in
[monoverse.json](../monoverse.json).

One part is used from beside, so it is a door:

- **on-exit**: all four transports tell how a call ended, and the one way to
  say it belongs to none of them.

One import is let through, as an exception:

- **alchemy uses websocket**: it puts that server on Cloudflare. It stays
  outside `rpc`, so an app that only makes calls never needs Alchemy.

## Where a change goes

| A change like this                                | goes here                       |
| ------------------------------------------------- | ------------------------------- |
| A rule on a call can carry something new          | `middleware`, then `http-api`   |
| Web requests send one more header                 | `transport/http`                |
| Wait longer before connecting again               | `websocket/client`              |
| Remember more while the server sleeps             | `websocket/server/stream-store` |
| The server needs something new from its host      | `websocket/server/contract`     |
| A new way for a call to travel                    | a new folder in `transport`     |
| Tell how long a call took as well as how it ended | `transport/on-exit`             |
| A clearer message when one side is too old        | `version-gap`                   |
| A new setting for the server on Cloudflare        | `alchemy`                       |
