# How the Cloud UI is designed

What the User agreed to, and why. The words for UI are in the
[web platform guidelines](../../../../.claude/skills/web-platform-guidelines/SKILL.md).

```
bottom tabs: Computers | Todos | …one for each App on the User's list
Computers    one page: Computers, Apps, Update, and adding both
  Computer   tap → Trail · which Apps it runs · Stop, Start, Remove
  App        tap → Trail · which Computers run it · Open, Remove
an App       the App itself, on the whole screen
```

## The rules

1. **Computers is always the first tab.** Every other tab is an App on the
   User's list, so the bar is the same with no Computer connected.
2. **An App owns its whole screen**, its swipes included. Connect draws nothing
   over it, and a swipe never changes tabs.
3. **Details open in the Trail.** There is no Settings screen: a setting lies
   with the thing it changes.
4. **An App's tab stays when its Computer goes offline**, and says so. It never
   moves to another Computer by itself.
5. **Color only shows a state.**
6. **An empty screen shows the next step.**

## What happens without asking

- A new User and a new Computer start with no Apps.
- An App added with only one Computer is turned on there. With more, its page
  opens to choose.
- Turning an App off keeps its data. Removing it from the list takes it off
  every Computer.
- Every change shows at once. If Cloud refuses it, it goes back and says why.
  Removing does too, as it deletes nothing: data stays on the Computer.
- One Update moves Connect and every App on the list.
- Cloud is read when the page opens, after a change, and on **Reload**. It is
  also read every 30 seconds while a Computer that should be online can't be
  reached and the page is in sight, and once when a Computer runs other Apps
  than Cloud said. A read that failed is tried again,
  ever more slowly. Never on any other timer.
- While the User is signed in, the page holds a connection to every online
  Computer, on every tab. A change goes to Cloud, and then only the Computers
  it touches are told to check with Cloud.
- A change for a Computer that is away is kept: "Ada-Mini will get this when
  it’s back."
- An App opens on the Computer used last on this device. Pressing its tab again
  asks for another, and is the way from an App to its settings.
- An App opened once keeps running behind the others.

## What was tried and left

- **Computers and Apps as two tabs**: an App needs both, so people went back
  and forth between them.
- **One Home that lists running Apps**: a tab for each App already does that,
  and Home needed a Computer to be of any use.
