## What it is

Signing in with Google, the same way in every shell. In a browser the page
goes to the sign-in page and comes back. In an app it opens the system's
own sign-in sheet, a real browser, and the app gets the result when it
closes.

## Why it matters

- Google refuses to sign anyone in inside an app's web view, so a web app
  in a shell needs the system's sheet.
- The sheet shares the browser's cookies, so someone already signed in to
  Google taps once.
- After signing in, every page on the domain is signed in, iframes on
  other origins included.

## What it can do

- **Sign in** through the system's sheet in the apps, and by leaving the
  page in a browser.
- **Come back** to the app through its own link scheme when sign-in ends.
- **Cancel** cleanly when the person closes the sheet.
- **Switch** between several accounts from the avatar at the foot of the
  sidebar.

## Limits

- On Android any app can claim the same link scheme, so the server only
  trusts a sign-in that also proves which app started it.
- On the desktop the browser tab can't be watched, so an unfinished sign-in
  is cancelled after ten minutes, or when another one starts.
- A browser has no sheet and needs none: sign-in leaves the page and comes
  back.
