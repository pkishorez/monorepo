# How the Cloud UI is designed

What the User agreed to, and why. The words for UI are in the
[web platform guidelines](../../../../.claude/skills/web-platform-guidelines/SKILL.md).

```
bottom tabs: ( Computers | Todos | …one for each App on the User's list )
the avatar   tap → Menu · accounts, Settings → Trail
the title    tap → Drawer · Computers | About, the same in Connect and every App
Computers    one page: a card for each Computer with the Apps it runs, Apps, Update, and adding both
  Computer   tap → Trail · which Apps it runs · Stop, Start, Remove
  App        tap → Trail · which Computers run it · Open, Remove
an App       the App itself, on the whole screen
```

## The rules

1. **Computers is always the first tab.** Every other tab is an App on the
   User's list, so the bar is the same with no Computer connected.
2. **An App owns its whole screen**, its swipes included. Connect draws nothing
   over it, and a swipe never changes tabs. On a phone the tabs go while the App
   asks for the full screen, and come back when it is done; beside a wide screen
   they stay, so nothing on it moves. Only the App on the screen
   can have it, and Back with it.
3. **Details open in the Trail.** A setting lies with the thing it changes.
   Settings holds only what is for all of Connect: the theme and the account.
4. **An App is opened once, for all its Computers.** Its page stays when they
   are all away, and it is told which one can be reached.
5. **Color only shows a state.**
6. **An empty screen shows the next step.**

## What happens without asking

- A new User and a new Computer start with no Apps.
- An App added with only one Computer is turned on there. With more, its page
  opens to choose.
- Turning an App off keeps its data. Removing it from the list takes it off
  every Computer.
- Every change shows at once. If Cloud refuses it, it goes back and says why.
  Removing does too: data stays on the Computer, and the files the App kept
  on this device go once Cloud agreed.
- **Update everything** moves Connect and every App on the list. **Update
  Notes** moves that App alone, and Cloud refuses it, saying why, when it needs
  a newer Connect. A dot on the Computers tab says something is newer.
- A newer build of the page itself is offered with **Reload page**, never taken
  by itself.
- Cloud is read when the page opens, after a change, when the network comes
  back, and when it is pulled down or on **Reload**. The
  newest versions are read when the page is looked at again, too. It is
  also read while a Computer that should be online can't be reached and the
  page is in sight, 2 seconds after it went and then ever more slowly, down to
  every 30 seconds, and once when a Computer runs other Apps
  than Cloud said. A read that failed is tried again,
  ever more slowly. Never on any other timer.
- While the User is signed in, the page holds a connection to every online
  Computer, on every tab. A change goes to Cloud, and then only the Computers
  it touches are told to check with Cloud.
- A change for a Computer that is away is kept: "Ada-Mini will get this when
  it’s back."
- Pressing an App's tab again opens its page, the way from an App to its
  settings.
- An App opened once keeps running behind the others.

## What works with no network

- After one visit, Connect opens with no network, signed in, showing the lists
  as they were.
- An App's screens are kept once their SHA-256 is checked: the version in use,
  and the older one only until the new one is here. Each App's screens are
  downloaded as soon as it is on the list, so it opens offline before it was
  ever opened.
- What an App stores is under its account and its id. No App reads another's,
  and no account another account's.
- A file is kept only when an App asks for it. One asked for while its Computer
  is away waits, and goes on where it stopped when the Computer is back, at a
  new address or with a new key too. Files arrive with the App closed.
- A file leaves the device only when its App forgets it, when the App leaves the
  User's list, on any device, or on **Sign out**.

## What signing out deletes

- **Sign out** deletes what this device holds for that account: the lists, with
  the addresses and keys of Computers, what each App stored, and the files it
  kept. An App's screens stay; they hold nothing of the User's.
- With more accounts on the device, only those signed out of are deleted, and
  the next one shows once that is done. Switching between them deletes nothing.
- When deleting takes longer than 10 seconds or fails, the User is signed out
  all the same and told that something is left.
- A session that only expired deletes nothing, so signing in again shows it all
  at once.
- A Computer's address and key are stored as they are. Only Connect's own pages
  can read them, an App never can, since its frame has an origin of its own. A
  Computer makes a new key each time Connect starts on it.

## What was tried and left

- **Computers and Apps as two tabs**: an App needs both, so people went back
  and forth between them.
- **One Home that lists running Apps**: a tab for each App already does that,
  and Home needed a Computer to be of any use.
- **An App on one chosen Computer**, with a drawer to choose: one page for all
  of them needs no choice, and shows what each one has.
