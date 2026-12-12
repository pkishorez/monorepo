# The story of Location

Location has one job: tell the app where the person is, once they say it may
know.

## The parts

```text
contract             says what every version must do
service              what an app calls: says if it may read the position, asks, and reads it
  browser            reads it with the browser's Geolocation API
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app asks `service` whether it may read the position. In the iOS and
Android apps, Capacitor's own `@capacitor/geolocation` reads it. Anywhere
else, the desktop app included, `service` loads `browser`, only then. Each
version fails in its own words, and `service` turns them into one
`LocationError`.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                                | goes here |
| ------------------------------------------------- | --------- |
| Ask for a rough position instead of a precise one | `service` |
| A clearer reason for a failed read                | `service` |
| Read the permission differently in a browser      | `browser` |
