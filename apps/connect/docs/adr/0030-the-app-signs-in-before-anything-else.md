# The App signs in before anything else

The App opens in the levels of
[ADR 0018](./0018-the-app-is-built-in-levels.md), and the Account level now
decides what is on screen. The Device is the root page, with three States:

| State       | When                                                       | Screen                        |
| ----------- | ---------------------------------------------------------- | ----------------------------- |
| `Opening`   | checking who is signed in, with no Account remembered here | a Spinner                     |
| `SignedOut` | the auth server says no Account is active                  | Sign in                       |
| `SignedIn`  | an Account is active, or remembered here while checking    | the rail, the panel, the page |

A returning visit shows the App at once for the Account auth-toolkit
remembers here, and moves to Sign in if the check says otherwise: a moment
of the wrong screen is the price of never waiting on the network to open.

When the active Account's Sign-in ends on its own, expired or revoked from
another device, no other Account becomes active. auth-toolkit's `SignedOut`
carries the Accounts still signed in on this browser, and Sign in offers
each, beside "Continue with Google", which goes to Google at once without
the auth server's Login Screen. Nothing is ever done as an Account the User
did not pick.

The URL never names an Account: auth-toolkit has one Active Account per
browser, shared by every tab and every app on its cookie domain, so an
Account in the URL would switch every tab when a link opened.

The Account menu is the account-switcher recipe's avatar at the rail's
foot, below Settings, its menu opening beside it. Settings no longer holds
it.

## Considered Options

- **The next Account becomes active when the active one's Sign-in ends**
  (in the auth server): rejected. The User comes back to a different
  Account than they left, and what they do next is done as it.
- **The Account in the URL** (`/u/:account/…`): rejected, for the shared
  Active Account above.
- **A Kabuki Query, kept in IndexedDB, for the list of Accounts**:
  rejected. auth-toolkit already keeps it, and keeps every tab in step; a
  second copy could disagree with it.
- **The Accounts remembered here, for "Signed in on this browser"**:
  rejected. They may be out of date; only the auth server's answer is.

## Consequences

- A page never draws "Sign in to see…": none is on screen while signed
  out. Routed pages still exist in every State, as Kabuki's Guards say, and
  read their Account from the Device.
- Switching Accounts, or one's Sign-in ending, forgets the saved copy only
  of Accounts no longer signed in on this browser.
