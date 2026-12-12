# The story of Share Target

Share Target has one job: receive a link that a person shares from another app,
and never lose it.

## The parts

```text
contract             says what every version must do
service              what an app calls: finds the links in what was shared, and forgets the ones taken
  browser            receives nothing, since no app can share to a page
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The Swift code in `ios/` and the Java code in `android/` receive what is shared
and save it, even with the app closed. `service` asks them for it, and keeps
only the first link in the text. Anywhere else, `service` says there is no
way to receive one, and why.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                     | goes here                                    |
| -------------------------------------- | -------------------------------------------- |
| Find a link written without `https://` | `service`                                    |
| Receive pictures as well as text       | `contract`, `service`, `ios/` and `android/` |
| What is saved while the app is closed  | `ios/` and `android/`                        |
