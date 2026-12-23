---
'@kestack/auth-toolkit': patch
'@kestack/connect-cloud-ui': patch
'@kestack/web-platform': patch
---

Local development signs in without Google. `authWorker({ google: fakeGoogle() })`, from the new `@kestack/auth-toolkit/worker/fake-google` door, opens a page to pick anyone at `kestack.test` where Google's would be, and `/api/auth/fake/sign-in?as=ada&return_to=<url>` signs in with no clicks. The Cloud UI and the Account menu now leave for Google at once, without the Login Screen. A browser's `signIn` fails `SignInCancelled` when the person comes back with the Back button, so the page no longer waits forever.
