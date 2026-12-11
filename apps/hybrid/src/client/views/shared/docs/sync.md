## What it is

An outbox for things the app sends to the server: a note, a like, a form.
Each is kept on the device until the server has it, and sent again if the
network drops, even after the app is closed.

## Why it matters

- People press Send on a train, in a lift, in airplane mode. Nothing they
  send should be lost.
- Each item is sent at least once, with a key the server uses to keep it
  only once.
- The app can treat sending as done the moment it's in the outbox.

## What it can do

- **Enqueue** a request with an id; a second one with the same id is
  refused.
- **Retry** with backoff when the server is down or busy, up to ten tries.
- **Fail** at once when the server says the request itself is wrong.
- **Follow** every change: pending, sending, sent or failed.

## Limits

- Safari, Firefox and the desktop app have no Background Sync, so items
  are sent only while the app is open, and the rest when it next opens.
- Android's Chrome sends in the background only once Chrome is opened
  again.
- The server must honour the `Idempotency-Key` header, or a retry after a
  lost reply is kept twice.
