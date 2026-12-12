# The story of Background Sync

Background Sync has one job: send a request that the app saved, even if the
network or the page is gone. You press save in a tunnel, close the page, and it
is sent when the train comes out.

## The parts

```text
contract             says what every version must do
service              what an app calls: saves a request, and tells how it goes
  browser            saves and sends from the open page
    background       sends after the page is closed
    outbox           the requests waiting to be sent
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app gives `service` a request, with an id of its own. In the iOS and
Android apps, the Swift code in `ios/` and the Java code in `android/` keep it
and send it. Anywhere else, the desktop app included, `service` loads
`browser`, only then.

`browser` puts the request in `outbox`, which keeps it on disk, and sends what
waits there. A browser can also run a small script of the site after its page
is closed. That script is called a service worker, and `background` is our
part of it. When the network comes back, the browser wakes it, and it sends
what is still in the same `outbox`. Only one of the two sends at a time, so a
request is not sent by both.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

A part uses only the parts below it, and `contract`, which is open to every
part. One part is used from beside, so it is a door, named in
[monoverse.json](../monoverse.json):

- **outbox**: `browser` fills it, and `background` sends from it. `background`
  runs with no page, so it can never go through `browser`.

There are no exceptions.

## Where a change goes

| A change like this                 | goes here                      |
| ---------------------------------- | ------------------------------ |
| Wait longer before trying again    | `browser/outbox`               |
| Send when the page is shown again  | `browser`                      |
| How long one wake-up keeps sending | `browser/background`           |
| A clearer error for a taken id     | `service`                      |
| A request carries something new    | `contract`, then every version |
