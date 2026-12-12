# 26. A native app that serves its own pages is a Device

Date: 2026-12-12

## Status

Accepted. Narrows [ADR 0025](./0025-a-native-app-signs-its-web-view-in-through-the-system-sheet-and-a-pkce-bound-code.md): its web view is a Browser only while its pages come from the Shared Cookie Domain.

## Context

ADR 0025 signs in a native app whose web view loads the live website. Connect now installs its pages as files and serves them itself, at `capacitor://localhost` on iOS and `https://localhost` on Android, so they work offline and keep their storage. Those origins are not under the Shared Cookie Domain. The Auth Worker's cookie never reaches them, and a Browser's calls, which carry only that cookie, cannot work there.

The program is still First-Party, and the Sign-in Sheet still has to do the signing in, because Google refuses a web view.

## Decision

Which Caller Kind a program is follows where its pages come from, not the device it runs on. A native app that serves its own pages is a Device: it keeps its own Sign-in token in a Sign-in Store in its own origin's storage, and sends it as a bearer.

1. It signs in through the same Sign-in Sheet and the same `native/start` and `native/finish` as ADR 0025.
2. It posts `{ code, verifier, as: "device", name? }` to `POST /api/auth/native/redeem`. The Auth Worker checks the verifier and the code as before, makes a new Sign-in for the User, and answers `{ token }`, the same kind of token a Device Login gives a CLI. It sets no cookie and reads none, and it needs no trusted origin: the verifier is the proof. `name`, as `app/version (host)`, is how the Home Page names the Sign-in, since a web view's User-Agent cannot be changed.
3. `deviceOrigins` lists the origins a Device's pages run at. Only `/get-session`, `/sign-out` and `/native/redeem` answer them through CORS, never with credentials, allowing `authorization`, `content-type` and `expect-user`.
4. `client/device` takes the sheet as `device({ sheet })`, the same `SignInSheet` that `browser({ sheet })` takes. Where no sheet is available it is a Device Login. App code keeps the same `Accounts`.

`auth.rpc` and `auth.http` already accept a Device's bearer, so a backend changes nothing but its own CORS for those origins.

## Considered options

- **Keep it a Browser and put the cookie on the custom origin.** Rejected: a cookie for the Shared Cookie Domain never goes to `capacitor://localhost`, and WebKit keeps no cookies for a custom scheme at all.
- **A token for a Browser.** Rejected: that is what ADR 0019 removed. A Device is already a program that holds its token, with a store and a sign-out built for it.
- **A fourth Caller Kind for native apps.** Rejected: it is a Device in every way that matters, a First-Party program holding a Sign-in token, and only how it signs in differs.

## Consequences

- The app's token lives in page JavaScript of pages the app shipped. It never reaches code the app did not ship: in Connect, a Plugin's page gets none, and the Hub makes its calls.
- Each phone the person signs in on is a Device on the Home Page, such as "connect on iPhone", and can be revoked there.
- A wrong verifier, a used code or an old one is refused as in ADR 0025.
- Accounts on the phone are not the web's: signing in or switching on the phone does not change the browser's Active Account.
