# How Connect's screens are designed

What the User agreed to, and why. The words for UI are in the
[web platform guidelines](../../../../.claude/skills/web-platform-guidelines/SKILL.md).

```
bottom tabs: ( Computers | Todos | …one for each App on any Computer )
the avatar   tap → Menu · accounts, Settings → Trail
the title    tap → Drawer · About, with its own Update; in an App, its Computers too
Computers    one page, a section for each Computer · + connects another
  Computer     its name and how it is · a tile for each App it runs, and Add · ⋯ Stop, Remove, Delete data
                   Add  tap → Drawer · the Apps it lacks, and From a folder → Dialog · pick, name, Add and build
    its name  tap → Trail · the Computer's page, with its agents
      agent   tap → Trail · its account; name, home folder, model, thinking, used first; Remove
      Add an agent  tap → Dialog · pick its home folder
    App  tap → Drawer · Update, or Reload and how its build went; Remove, Open
an App       the App itself, on the whole screen
```

## The rules

1. **Computers is always the first tab.** Every other tab is an App on any
   of the User's Computers, so the bar is the same with none of them connected.
2. **An App owns its whole screen**, its swipes included. Connect draws nothing
   over it, and a swipe never changes tabs. On a phone the tabs go while the App
   asks for the full screen, and come back when it is done; beside a wide screen
   they stay, so nothing on it moves. Only the App on the screen
   can have it, and Back with it.
3. **Details open in the Trail.** A setting lies with the thing it changes.
   Settings holds only what is for all of Connect: the theme, Haptics and the account.
4. **An App is opened once, for all its Computers.** Its page stays when they
   are all away, and it is told which one can be reached.
5. **One color on a screen, on its next step.** Connect a Computer when there is
   none, Add when the only Computer has no Apps, Send when there is something to
   send. Beside that, color only shows a state.
6. **An empty screen shows the next step.**
7. **Computers answers at a glance.** Each Computer shows its name, one or two
   words on how it is, and its Apps. A sentence is there only when the User has
   something to do, and nothing has to be opened to add, open or update an App.
   Each Computer is one surface. One that is well has a green dot, and no word.
8. **What was done is a toast, with Undo.** So is what went wrong. A line on the
   page is only for what is still so, such as a Computer that is away.
9. **One of a few is one press.** A drawer of choices closes as one is picked.
   Only one that holds several switches has a **Done**.
10. **It is felt, never heard.** Presses, changes, swipes, what is sent and what
    is asked are felt on a phone, in Apps too: a light tap for something small, a firm one for a button, one for each touch. **Haptics** in Settings turns it off,
    for this device. Connect has no sounds.

## Signed out: the landing

It is the Cloud UI's, and the first thing anyone sees of Connect.

- **One globe says what Connect is.** It turns once round the world: the US, Brazil,
  Europe, Africa, India, Japan. At each a Computer is set down, its Apps slide out, and
  a line joins it to the one phone in front. Europe goes away and comes back.
- **Nothing bounces, and nothing is slow motion.** A Computer lands fast and stays still.
- **It answers a finger** with a ripple and a light tap. It needs no touch to be understood.
- **One action**, Continue with Google, at the thumb. It opens Google and says so in the same
  place, with nothing on the page moving.
- **What went wrong takes the place of the line under the title**, never a second line.
  When the sign-in can’t be reached, the one action is **Try again**.
- **The theme is at the top right**, as no Settings can be reached yet.

## Signed in: Connect opens

The landing does not go away: it turns into the opening.

- **Signed in, the button goes** and the words become "Welcome, Ada". The Computers run
  along their lines into the phone, which comes to the middle and grows. It is the loader:
  its Apps light up in turn while nobody knows how long, and one by one as Connect arrives.
- **One line says what happens**: "Opening Connect…". Only a wait makes it say more:
  "Finding your Computers…", "Getting Connect… 50%", "Cloud can’t be reached. Trying again…".
- **Every line can be read.** It stays for 1.2 seconds, and a step that is over before then
  is never named. So the fastest opening takes 1.2 seconds, and nothing flickers.
- **Connect opens out of the phone** until it is the screen, and so does what a new person
  sees first, and why it could not open.
- **It never gives up on Cloud**, and asks again every 3 seconds. After 7 it offers **Sign out**.
- **A device that knows the account has no opening**: Connect is there at once.

## An App from a folder

- **Add is always there**, on every Computer, with every App already on it, as the last row of
  its Drawer is **From a folder**.
- **Folders that are not ready are shown, not hidden**, each with what is missing.
  One that is ready says how it will be built.
- **A Local App says so**: "Local" under its tile, and "Local · Computer" under its title.
- **Reload stands where Update does**, in the App's own Drawer and in its tile's.
  It is quiet, since nothing waits for it.
- **What works stays on the screen** while it builds, and when the build fails.
  Under the title it says "Building…" or "Build failed".
- **The Drawer answers in this order**: what happened, what to do, the tool's own words with
  **Copy error**, then how long it took and the last few builds.

## A Computer's agents

- **Each account is an agent**, and an agent is a home folder. The usual folders
  of Claude and Codex are there by themselves; another is added by picking its folder,
  and named after it.
- **The row says who is signed in**, or the one thing to do: "Sign in needed",
  "Not installed". The agent's page then says what to run, ready to copy, and
  **Check again**.
- **Folders that can't be picked are shown**, with why: "Already added", "This is
  Codex, not Claude".
- **Every setting is there at once**, on one page: a choice opens a Drawer, a name a
  Dialog. Model and Thinking are Automatic until the User chooses.
- **Removing an agent happens at once**, with **Undo**. Its folder is never touched.
- **While the Computer is away** the page shows what it said last, and nothing can
  be changed.

## What happens without asking

- A new User and a new Computer start with no Apps.
- An App is added to one Computer at a time, in that Computer's section, and gets
  a tab with the first.
- Removing an App from a Computer happens at once, with **Undo**, and keeps its
  data. What is left behind can be deleted in that Computer's "⋯".
- Every change shows at once. If Cloud refuses it, it goes back and says why.
  Once an App is on no Computer and Cloud agreed, the files it kept on this
  device go.
- **Update moves one thing**, on every Computer: an App from that App, Connect from
  Connect. It says first what will restart, and nothing moves before it is
  pressed, these screens included. Several may be on their way at once.
- An update shows where it matters: a dot on the tab of each App that changed,
  "Update available" under its title, and **Update** in its About and its tile's
  Drawer. The Computers tab has a dot only for Connect's own, which is in the
  About of **Connect** and nowhere else.
- **Every About says how it stands**, Connect's and each App's, and so does a tile's
  Drawer: "Up to date", when it was released, and **Check for updates**. When an
  update waits the same row says so, with **Update**, so nothing moves. It never says
  "Up to date" when Cloud could not be asked.
- Every title has a line under it. Under **Connect** it is how many Computers are
  connected: "2 Computers connected", "1 of 2 Computers connected".
- A Computer on another Connect server is **Waiting to update**: it was away when
  the User updated, and catches up by itself.
- After an update the page reloads into the new screens, on the User's other
  devices too, and only if Connect itself changed. A newer build of the page
  around them comes along then, or the next time Connect is opened.
- Cloud is read when the page opens, after a change, when the network comes
  back, and when it is pulled down or on **Check for updates**. Whether there is an update is
  read when the page is looked at again, too. It is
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
- Pressing the tab of the App you are in does nothing.
- An App opened once keeps running behind the others.

## What works with no network

- After one visit, Connect opens with no network, signed in, showing the lists
  as they were.
- An App's screens are kept once their SHA-256 is checked: the ones in use,
  and the older ones only until the new ones are here. So are Connect's own. Each App's screens are
  downloaded as soon as it is on a Computer, so it opens offline before it was
  ever opened.
- What an App stores is under its account and its id. No App reads another's,
  and no account another account's.
- A file is kept only when an App asks for it. One asked for while its Computer
  is away waits, and goes on where it stopped when the Computer is back, at a
  new address or with a new key too. Files arrive with the App closed.
- A file leaves the device only when its App forgets it, when the App is on no
  Computer any more, when its Computer is removed, or on **Sign out**.
- What an App stored of a Computer goes when that Computer is removed, and all of
  it when the App is on no Computer.

## What signing out deletes

- **Sign out** deletes what this device holds for that account: the lists, with
  the addresses and keys of Computers, what each App stored, and the files it
  kept. Its copies of Connect's and each App's
  screens go too.
- With more accounts on the device, only those signed out of are deleted, and
  the next one shows once that is done. Switching between them deletes nothing.
- When deleting takes longer than 10 seconds or fails, the User is signed out
  all the same and told that something is left.
- A sign-in that expired, or was ended from elsewhere, deletes the same: signed
  out means nothing is left. Being offline is not signed out, and deletes nothing.
- What a clean-up did not get to is deleted the next time Connect opens.
- A Computer's address and key are stored as they are. Only Connect's own pages
  can read them, an App never can, since its frame has an origin of its own. A
  Computer makes a new key each time Connect starts on it.

## What was tried and left

- **One Update for Connect and every App**: pressing it in one App restarted the
  others, and each place offered what belonged to another.

- **A bare list of the Computers' names**, each opening a page with its Apps:
  it said nothing, and everything was one page further away.
- **An App's page, with a switch for each Computer**: the same thing could be
  done in two places, and pressing an App's tab again led there unasked.
- **A card for each Computer, one for the update and a list of every App**, all
  on one page: too much at once for a page that is seldom needed.
- **Computers and Apps as two tabs**: an App needs both, so people went back
  and forth between them.
- **One Home that lists running Apps**: a tab for each App already does that,
  and Home needed a Computer to be of any use.
- **An App on one chosen Computer**, with a drawer to choose: one page for all
  of them needs no choice, and shows what each one has.
