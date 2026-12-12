# The story of Notifications

Notifications has one job: reach a person who is not looking at the app.

## The parts

```text
contract             says what every version must do
service              what an app calls: says if it may notify, asks, shows and schedules
  browser            shows one with the browser's Notification API
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app asks `service` whether it may notify. In the iOS and Android apps,
Capacitor's own `@capacitor/local-notifications` shows each one, now or later.
Anywhere else, the desktop app included, `service` loads `browser`, only then,
and offers only the ones shown at once.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                         | goes here                                |
| ------------------------------------------ | ---------------------------------------- |
| A notification carries a picture           | `contract`, then `service` and `browser` |
| A clearer reason why there are none        | `service`                                |
| Show one differently in Android's browsers | `browser`                                |
