# The story of Share

Share has one job: hand words and a link to the system's share sheet, or copy
them where there is none.

## The parts

```text
contract             says what every version must do
service              what an app calls: says if there is a sheet, and shares or copies
  browser            opens the sheet with the browser's Web Share API
desktop              opens the share menu on a Mac
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app asks `service` whether there is a sheet. In the iOS and Android apps,
Capacitor's own `@capacitor/share` opens it, and in the desktop app on a Mac,
`desktop` does. `desktop` runs in the app's main process, never in the page.
Anywhere else, `service` loads `browser`, only then, or copies the link to the
clipboard itself.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                    | goes here                      |
| ------------------------------------- | ------------------------------ |
| Share a file as well as words         | `contract`, then every version |
| What is copied when there is no sheet | `service`                      |
| Where the menu opens on a Mac         | `desktop`                      |
