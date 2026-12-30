# Account Switcher

The Account Switcher shows who is signed in to a Kabuki app in the browser,
as auth-toolkit's `Accounts` says, and holds the menu to switch, add and
sign out. It is a Child of the root page, which draws its View in the
header, and Provides `CurrentAccount` to every page.

## How it works

1. **Follow.** Each change of `Accounts.state` becomes a `Changed`
   Message. A switch under way is timed, as below.
2. **Act.** Switching, adding and signing out are Messages, each one
   Command on `Accounts`. One runs at a time; the rest are refused.
3. **Share.** The root page Provides `CurrentAccount.layer`, naming
   `CurrentAccount.capabilities`. A page reads who is signed in, and the
   switch on screen, from it, and asks for the same actions. What a page
   asks comes to the Account Switcher as its own Messages, and what it
   reads is the Account Switcher's Model.

`AccountSwitcherLive` has its type written out, because the type `build`
infers names Kabuki's internals.

## Timing a switch

A switch is timed as the Router times a move. Under way past 150ms, it
shows; once shown it stays at least 300ms. Until it ends, the Account
before stays the one shown, and then the new one takes its place in one
step. A quick switch shows nothing.

A switch ends when its answer is shown, not when the call returns. An
answer that comes soon after the switch showed waits out the minimum
first.

## What it draws

The header's slot holds "Sign in" when signed out, the Account menu when
signed in, and while checking, the avatar of the Account last seen here,
or nothing. A server draws it checking; the browser fills it in.

The slot is the avatar's 44px target, and as wide as the "Sign in" button
only when signed out, so there is no gap beside an avatar. Its width moves
between the two with a short ease-out, so what sits beside it glides
rather than jumps, and at once under reduced motion. What it holds is
right-aligned and clipped to it, with room for a focus ring, so the button
is uncovered as the slot widens.

The Account menu is the Auth Worker's. On top, on its own surface, sit the
Active Account and a quiet "Sign out" for it alone; then the other Accounts
to switch to; then adding one, and signing out of them all. Names and
emails are cut with … and shown whole in a title. An action stays open on
its item, busy, until it is done. Until a switch shows, its disabled items
look as they did. Once an action is done the menu closes; one that failed
stays open to say why.

`AccountSwitcherRail` is the same menu at the foot of a rail, opening
beside the avatar. It draws nothing when signed out: an app with a rail
draws its own sign-in there.

`AccountSwitcherList` is the menu as a list, for a sheet a finger opens,
such as a Drawer. Its rows are 56px, set apart by hairlines, and the
Active Account is checked. `AccountList` is those rows alone, for an app that
keeps its own state of who is signed in.
