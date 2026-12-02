---
'@kestack/web-platform': patch
---

The Account Switcher can sit at the foot of an App Shell's rail, and the App Shell's rail stays on screen after a phone-width page widens.

**Added**

- `AppShell`'s `foot`: one control below the `end` entries that is no page, such as the Account Switcher's avatar.
- `AccountSwitcherRail` (`./recipes/account-switcher`): the Account menu's avatar for that `foot`, its menu opening beside it and growing upward; the avatar last seen here while checking; nothing signed out.

**Fixed**

- An `AppShell` drawn below 768px and then widened past it kept its rail and Nested Panel hidden: the drawer's `visibility: hidden` stayed on it.
