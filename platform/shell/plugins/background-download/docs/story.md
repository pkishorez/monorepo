# The story of Background Download

Background Download has one job: finish a large download, even if the page is
closed. You start a film, lock the phone, and it is there when you come back.

## The parts

```text
contract             says what every version must do
service              what an app calls: starts a download, and tells how it goes
  browser            downloads from the open page
    background       saves the file after the page is closed
    store            the saved downloads
desktop              downloads in the desktop app
shared               small helpers several parts use
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app gives `service` an address, with an id of its own. In the iOS and
Android apps, the Swift code in `ios/` and the Java code in `android/`
download it. In the desktop app, `desktop` does, in the app's main process, so
it goes on with the window closed. In a browser, `service` loads `browser`,
only then.

`browser` writes the download in `store` and starts it. Some browsers can
finish a download on their own, and then wake a small script of the site that
runs with no page open. That script is called a service worker, and
`background` is our part of it: it puts the file in the same `store`. In the
other browsers, `browser` downloads the file itself while the page is open.

`shared` says when a download is over, and turns a file's bytes into text and
back, since only text can cross from an app to its page.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

A part uses only the parts below it, and `contract` and `shared`, which are
open to every part. One part is used from beside, so it is a door, named in
[monoverse.json](../monoverse.json):

- **store**: `browser` writes a download there, and `background` saves its
  file. `background` runs with no page, so it can never go through `browser`.

There are no exceptions.

## Where a change goes

| A change like this                            | goes here                      |
| --------------------------------------------- | ------------------------------ |
| Try again when the connection drops           | `browser`                      |
| What the browser's own notice says at the end | `browser/background`           |
| Keep one more thing about each download       | `browser/store`                |
| Carry on after the desktop app restarts       | `desktop`                      |
| A clearer error for a missing file            | `service`                      |
| A download has a new state                    | `contract`, then every version |
