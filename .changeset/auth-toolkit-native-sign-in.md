---
'@kestack/auth-toolkit': patch
'auth-worker': patch
---

A native app's web view can now sign in. Google refuses to sign in inside a web view, so `browser({ sheet })` signs in through the system's sign-in sheet instead and finishes on the same page. Page code still never holds a token.

**Minor**

- `browser({ sheet })` takes a `SignInSheet`: the app's scheme, whether a sheet can open here, and how to open one. While a sheet is available, `signIn()` and `signIn({ provider: 'google' })` open it and complete in place, with the new Account active. Without one, sign-in leaves the page as before.
- `SignInCancelled`, from `client`, is the error when the person closes the sheet. Nothing changes.
- `authWorker({ nativeSchemes })` lists the schemes a native app may be opened with when its sheet ends. Without it, native sign-in is off. The Auth Worker serves `GET /api/auth/native/start` for the sheet and `POST /api/auth/native/redeem` for the page. The sheet ends on `<scheme>://signed-in?code=…`, and only the page holding the PKCE verifier can redeem that code, within three minutes and once.
- The web view gets a Sign-in of its own beside its other Accounts. Signing out there leaves the sheet's Sign-in alone.
- The auth worker lists `app.kishore.hybrid`.
