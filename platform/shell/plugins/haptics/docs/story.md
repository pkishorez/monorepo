# The story of Haptics

Haptics has one job: make the phone tap back when a person presses something.

## The parts

```text
contract             says what every version must do
service              what an app calls: says what the device can play, and plays it
  browser            buzzes with the browser's Vibration API
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app asks `service` what the device can play. In the iOS and Android apps,
Capacitor's own `@capacitor/haptics` plays it. Anywhere else, `service` loads
`browser`, only then.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                          | goes here                                |
| ------------------------------------------- | ---------------------------------------- |
| A new kind of feedback                      | `contract`, then `service` and `browser` |
| A clearer reason why there is none          | `service`                                |
| A different buzz for a warning in a browser | `browser`                                |
