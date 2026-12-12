# The story of Auth Session

Auth Session has one job: let a person sign in from inside an app, in a window
that Google trusts.

## The parts

```text
contract             says what every version must do
service              what an app calls: says if there is a sign-in sheet, and opens it
  browser            says there is no sheet, since a browser needs none
desktop              opens the person's own browser, and waits for the answer
```

Every plugin has this shape. What each part may hold and use is in
[docs/plugins.md](../../../../../docs/plugins.md).

## How they work together

The app asks `service` for a sign-in sheet. The Swift code in `ios/` and the
Java code in `android/` open the system's one, and `desktop` opens the
person's browser. `desktop` runs in the desktop app's main process, never in
the page. Each hands back the address the sign-in ended on. In a browser,
`service` loads `browser`, only then, which says there is no sheet: the app
leaves the page to sign in, and comes back.

`accounts`, also in `service`, gives that sheet to auth-toolkit, so most apps
never call it themselves.

What each platform does, and why, is in [docs/platforms.md](./platforms.md).

## The doors

There are none, and no exceptions. A part uses only the parts below it, and
`contract`, which is open to every part.

## Where a change goes

| A change like this                                 | goes here |
| -------------------------------------------------- | --------- |
| A clearer reason why sign-in failed                | `service` |
| Wait longer for a sign-in to finish on the desktop | `desktop` |
| Sign-in on iOS keeps no cookies                    | `ios/`    |
