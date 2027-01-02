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
    websocket        an open connection to a server
      client         the app's side; reconnects
      server
        long-running   the server's side, in a program that never sleeps
        durable-object the server's side on Cloudflare, which sleeps
          replay       where a stream was, for after a sleep
          fake         a Durable Object for tests
        connection     what both know of one connection, and when it ends
      key            the secret both sides know, for long-running
      serialization  JSON, or binary for calls that carry bytes
    message-port     between two windows
    in-process       both sides in one program
    on-exit          tells how a call ended
    reopen           says when an open connection is out of date
http-api             the same rules for plain web addresses, without RPC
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

### Where the websocket server runs

There are two servers, and the app's side is the same for both.

`long-running` is for a program that keeps running, as Connect's servers on a
person's own computer do. It remembers its connections by simply holding them.

`durable-object` runs inside a Cloudflare Durable Object: a small program with
its own storage. It sleeps to save money while its connections stay open, and
wakes when a message comes, remembering nothing. So it keeps in that storage who
was connected and what each was still listening to
([why](./adr/0006-the-durable-object-server-is-built-on-alchemy.md)).

Why each way to travel works as it does is in
[transports.md](./transports.md).

## The doors

A part uses only the parts below it. What does not fit that is named in
[monoverse.json](../monoverse.json).

Some parts are used from beside, so each is a door:

- **on-exit**: all four transports tell how a call ended, and the one way to
  say it belongs to none of them.
- **reopen**: `auth-toolkit` says when a connection is out of date, without
  shipping the code that makes one.
- **connection**: both websocket servers give handlers a connection's value and
  end a connection the same way. `auth-toolkit` uses it to close the connection
  of someone who signed out.
- **key**: the websocket client offers it, and the long-running server compares it.

## Where a change goes

| A change like this                                | goes here                     |
| ------------------------------------------------- | ----------------------------- |
| A rule on a call can carry something new          | `middleware`, then `http-api` |
| Web requests send one more header                 | `transport/http`              |
| Wait longer before connecting again               | `websocket/client`            |
| Remember more while the server sleeps             | `server/durable-object`       |
| A new way for a call to travel                    | a new folder in `transport`   |
| Tell how long a call took as well as how it ended | `transport/on-exit`           |
