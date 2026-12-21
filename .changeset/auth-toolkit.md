---
'@kestack/auth-toolkit': patch
---

**Minor**

- `DeviceSignIn`, provided by `device()` and the Sign-in fake, gives a program the sign-in its Device keeps, token included, and tells when another program on the Device changes it.
- The Sign-in fake's `SignInElsewhere` control signs someone in without the app asking, as a terminal does.

A device sign-in in a native app or a browser no longer fails to start: where the bundler gives an empty `node:os`, the device names itself by its system instead.

`fakeDeviceSigning` signs a device's calls with the `signIn` fake's `DeviceSignIn`, as `device` does, so a program on a device and a browser tab can share one page.

A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.
