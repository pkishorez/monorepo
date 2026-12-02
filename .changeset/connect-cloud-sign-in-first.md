---
'@kestack/connect-cloud': patch
---

The App signs in before anything else: with no Account active it shows only a Sign-in screen, with no rail and no pages behind it.

**Changed**

- The App's root page has three States: `Opening` while a first visit checks who is signed in, asking again every few seconds and saying so when offline, `SignedOut`, and `SignedIn`. A returning visit opens straight into the App for the Account last signed in here, and moves to Sign in if the auth server says otherwise.
- Sign in, left for Google and come back to with the browser's Back, is ready to use again rather than stuck waiting on Google.
- Sign in offers "Continue with Google", which goes to Google at once rather than through the Login Screen, and each Account still signed in on this browser when the active one's Sign-in ended. Nothing switches Account on its own.
- The Account menu is an avatar at the foot of the rail, below Settings, and leaves Settings' Account section, which shows the name and email.
- An Account still signed in on this browser keeps its saved copy when the active one's Sign-in ends; only Accounts no longer signed in here are forgotten.

**Removed**

- The "Sign in to see your Computers" and "Sign in from Settings to start" notes, which no screen shows any more.
