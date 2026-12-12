# The story of Local Pages

Local Pages has one job: keep web pages on the phone, and serve them from
there, each on an origin of its own.

## The parts

```text
contract             says what every version must do, and what a bundle's manifest holds
service              what an app calls: says whether the app can serve pages, and installs and serves them
  browser            serves nothing, since a browser cannot serve pages from disk
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The Swift code in `ios/` and the Java code in `android/` do the work: each
has a `Store` that downloads a bundle, checks it and keeps it on disk, and a
server that answers the web view's requests for a page's host from it
(`SchemeHandler` on iOS, `LocalPagesWebViewClient` on Android). `service`
asks them, and says why there are no local pages anywhere else.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                           | goes here                                      |
| -------------------------------------------- | ---------------------------------------------- |
| A new field in the manifest                  | `contract`, then `ios/` and `android/` `Store` |
| A new file type served with its Content-Type | `ios/` `SchemeHandler`, `android/` client      |
| A clearer reason why pages cannot be served  | `contract`, `service`, and `ios/` `support`    |
