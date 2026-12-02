---
'@kestack/auth-toolkit': patch
---

When no Account is active, `Accounts` says which are still signed in on this browser, so an app can offer them rather than sign the User in again, and the Google button follows web-platform's dark theme.

**Changed**

- `AccountsState.SignedOut` carries `accounts`: those still signed in here, in sign-in order, none active. It is empty when nobody is signed in; it holds the others when the Active Account's Sign-in ended on its own, expired or revoked from another device. No other Account becomes active then: the User picks one, and `switchTo` makes it active. Code that builds the state writes `AccountsState.SignedOut({ accounts: [] })`.
- Signing in with none active counts the Accounts still signed in toward `maxAccounts`, and asks as adding one beside them, so a sign-in past the most fails at once with `AccountLimitReached`.
- `GoogleButton`'s `auto` theme is dark under web-platform's `data-ui-theme="dark"` too, beside `.dark` and `data-theme="dark"`.

**Added**

- The Sign-in fake's `EndSignIn` control ends the Active Account's Sign-in, leaving the others signed in and none active, as one that expires does. The app sees it at its next check, as when the tab is shown again.
