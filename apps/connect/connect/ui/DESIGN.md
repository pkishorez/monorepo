# How Connect's screens are designed

What the User agreed to, and why. The words for UI are in the
[web platform guidelines](../../../../.claude/skills/web-platform-guidelines/SKILL.md).

```
bottom tabs: ( Computers | Assistant | …one for each App on any Computer )
Computers    no Computer: how to bring one · one: its page, right here · more: a list of them
  Computer     its Apps · its accounts · its models · Stop, Start, Remove
    App          tap → Trail · its settings: Update, Remove · Open at the thumb
    Add an App   tap → Drawer · the Apps it lacks, and From a folder → Dialog · pick, name, Add and build
    account      tap → Trail · sign-in, what is left, its models, name; Sign out
    Add an account  tap → Drawer · Claude, ChatGPT, Grok… and every other provider
    Favourite models  tap → Trail · tabs: Favourites | All
      a favourite     tap → Drawer · thinking, speed, Start new chats with it, Remove
  the avatar   tap → Trail · Settings: accounts, this device, Connect's update · hold → Menu · accounts
Assistant    its chats · a new chat at the thumb
  a chat       tap → Trail · what was said, and a reply at the thumb
  the Composer one bar: + for files, its field, its model, and Talk
  its model    in the bar → Drawer · Favourites and each account as tabs, thinking, speed
    its Apps     the last row there → the same Drawer · a switch for each, Back to the model
the title of an App   tap → Drawer · About, with its own Update, and its Computers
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
3. **A setting lives on the thing it changes**, and opens in the Trail from
   wherever it is needed. An App's is on that App's page, an account's on that account's.
   Models have one page for the whole Computer, as a favourite may be of any account.
   A chat's are in its Composer: its model, with its thinking and speed, and under
   them the Apps it may use.
   Settings holds only what is for all of Connect: the accounts, this device
   (theme, reduce motion, haptics) and Connect's own update.
4. **An App is opened once, for all its Computers.** Its page stays when they
   are all away, and it is told which one can be reached.
5. **One color on a screen, on its next step.** Connect a Computer when there is
   none, Add when the only Computer has no Apps, Send when there is something to
   send. Beside that, color only shows a state.
6. **An empty screen shows the next step.**
7. **Computers answers at a glance.** With one Computer, its page is the first
   screen, so nothing has to be opened to add or reach an App. With more, each is a
   row with how it is. A line under a name says one thing, and only what is not well
   has a word. **An amber dot leads to its fix**: on the tab, then on the row to press.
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
- **A Local App says so**: "Local" under its name, and "Local · Computer" under its title.
- **Reload stands where Update does**, in the App's own Drawer and in its settings.
  It is quiet, since nothing waits for it.
- **What works stays on the screen** while it builds, and when the build fails.
  Under the title it says "Building…" or "Build failed".
- **The Drawer answers in this order**: what happened, what to do, the tool's own words with
  **Copy error**, then how long it took and the last few builds.

## A Computer's accounts and models

- **Accounts come first, then models.** An account is a plan the User signed in to, or a key.
  Which program runs it is never shown, and neither is where its files lie.
- **The row says who is signed in and what is left**, or the one thing to do: "Sign in
  needed", "Not installed".
- **Signing in happens on the account's page.** It opens the provider's own page, and
  brings a code back or shows one to type there. A failed one says why, with **Try again**.
- **Usage is what is left**, now and this week, and when it is full again. What was
  known shows at once, and is asked again behind it each time the page opens.
- **Connect never picks another account by itself**, however little is left.
- **Claude Code asks for something only when it must**: **Install** when it is missing, **Update** when it
  is too old, and a line to do it on the Computer when Connect can't.
- **One page holds every model of a Computer**, by account, each with a star. What is
  starred is a favourite, in the order the User starred them, and **the first one starts every
  new chat**. There is no model to choose on an account.
- **A chat picks among the favourites** first, then any model of each account. A chat that
  began keeps its account, so there it picks among that one's models.
- **Signing out asks first**, as it can't be undone without signing in again. Its chats stay to read.
- **While the Computer is away** the pages show what they said last, and nothing can
  be changed.

## Talking to the Assistant

- **The bar has three looks**, the same whether the Assistant works or not. Empty: **+**, the
  field, the model and **Talk**. Recording: ✕, the sound, ✓ and **Send**. With words or files:
  the files, the words under them, **Talk** to say more, and **Send**.
- **Spoken and typed words are one text**, in one field. Pressing the words edits them.
- **Nothing listens before Talk is pressed**, and nothing is sent by itself, however long it
  is quiet.
- **Talk says "Starting…" until the microphone truly hears, then "Listening…"**, with a light
  touch and the dots that move with the voice: now speak. ✕ and ✓ stop it, and Send sends only
  what was typed before. One that does not start says why, with **Try again**.
- **Send is there from the moment Talk is pressed.** It never waits for the words: they are
  sent once they are written down. With nothing said, nothing is sent.
- **A button that can do nothing is not there**, rather than grey. Send is gone while the
  Assistant waits for an answer to its question, and while a file could not be uploaded.
- **What is said while the Assistant works reaches it at its next step.** It is never queued.
  **Stop**, above the bar, ends all of it, what was said meanwhile included.
- **The model can be changed at any time**, but not while recording. A new one
  starts with the next reply. The button names the model, and a screen reader the account too.
- **Which Apps a chat may use is the last row under its models**, and nowhere in the bar, as
  few ever change it: "Apps", with "All", "3 of 5" or "None". It turns the Drawer to a switch
  for each, at the same height, so **Done** stays where it is. Back, a swipe right and the
  address lead to the models again.
- **Every App is on, one added later too.** A chat keeps what is off, and it counts from the
  next message. A new chat starts with all of them on. With no App there is no row.
- **A phone call ends the recording**, and what was said is kept, never sent.
- **The bar grows upward**, to two lines with words in it, to four while a long text is
  typed or the words of a recording are pressed, and by one row of files. **+** never moves, and
  the hint beside it slides over it. It is the one thing here whose height moves:
  it is small, and its words and buttons stay where they are while it grows.
- **✕ throws away only what was just said**, with **Undo**, also a recording whose words
  could not be written down: its sound is deleted once Undo is gone. ✓ stops listening and keeps the
  words.
- **The phone's keyboard rises only when the field is tapped.**
- **Without a microphone**, or in an app too old for one, there is no Talk.
- **Words that could not be written down are not lost**: **Try again** uses the sound that
  was kept.
- **One Microphone for all of Connect.** Leaving the chat does not stop it: a pill says where
  it listens. Pressing it goes back, its ✕ throws the recording away. Talking in another
  chat moves the Microphone there, and the first chat keeps its words.
- **Unsent words stay in their chat**, through other chats, Apps and Computers. A chat that
  is removed while it listens stops listening, and Undo brings its words back too.
- **Sending never moves the User.** Words still being written down when they leave are sent
  behind, and not at all when a new chat is by then on another Computer: they stay unsent.
- **Firm is felt for Talk and Send**, success for ✓, light for the rest.

## Files in a message

- **+ opens the device's own picker**, with photos, camera and files. A picture or a file can be
  pasted too, or dropped anywhere on the chat, which says so while something is held over it.
- **Files upload from the moment they are added**, several at once, while the words are still
  written. Each is a chip above the words: a picture as itself, anything else with its name, type
  and size. A ring shows how far it is, and ✕ removes it at once.
- **Send never waits for a file.** The message is in the chat at once, with how far its files
  are, and goes by itself once they are there, also after the User left the chat or Connect was
  closed and opened again. What is said after it in that chat waits behind it, in order. Other
  chats carry on. Nothing uploads while Connect is closed.
- **Until it is sent it can be cancelled.** Its words and files are then back in the bar, and the
  chat is gone if it never started, so nothing is lost and sending again is one press.
- **A file that stopped says why**, above the bar or under its message, with **Try again**. A line
  that drops and a Computer that is away are no problem: it goes on by itself where it was.
- **A file this device could not keep is asked for again** after a reload, by its name, and goes
  on where it was, also under a message that waits. Another file in its place is refused, and a
  newer version of it starts from zero.
- **A message whose chat is gone gives its words and files back**, to the field of a new chat.
- **✕ hands the focus to the next ✕**, and after the last one to the field where there is a mouse.
- What can't be added is refused at once, in words: more than 2 GB, an empty file, a folder.
- **In the chat a picture keeps its place before it is there**, and opens in full. Any other file
  is a chip that opens it, or downloads it.

## What happens without asking

- A new User and a new Computer start with no Apps.
- An App is added to one Computer at a time, on that Computer's page, and gets
  a tab with the first.
- Removing an App from a Computer happens at once, with **Undo**, and keeps its
  data. What is left behind can be deleted on that Computer's page.
- Every change shows at once. If Cloud refuses it, it goes back and says why.
  Once an App is on no Computer and Cloud agreed, the files it kept on this
  device go.
- **Updating Connect updates every App of yours with it**, on every Computer, as they
  restart with Connect anyway. Updating an App, from that App, moves only it. Update says first what will restart, and nothing moves before it is
  pressed, these screens included. Several may be on their way at once.
- An update shows where it matters: a dot on the tab of each App that changed,
  "Update available" under its title, and **Update** in its About and its settings.
  The Computers tab has a dot for Connect's own, which waits as **Update** beside the
  account at the top of the Computers and in **Settings**, and for an
  account that new chats start with when it is signed out.
- **Every About and every App's settings say how it stands**, and so does Settings for
  Connect: "Up to date", when it was released, and **Check for updates**. When an
  update waits the same row says so, with **Update**, so nothing moves. It never says
  "Up to date" when Cloud could not be asked.
- The Computers title is the Computer's own name when there is one, over how it is. With
  more it is "Computers", over "2 online" or "1 of 2 online".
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
  than Cloud said. While a Computer is awaited, on **Connect another Computer** or
  with none yet, it is read every 3 seconds. A read that failed is tried again,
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

## What moves

- **A list moves the same way whatever changed it**, you or something outside: what is
  new fades into its place, what is removed goes at once, and the rest slides. `Settle`
  does it. What a page opens with is simply there.
- **You feel what you did or waited for**, never what happens by itself: a Computer you
  were waiting for is felt as it lands, one that goes away is not.
- **Reduce motion** follows the device until it is chosen in Settings. Apps follow it too.

## What signing out deletes

- **Sign out** deletes what this device holds for that account: the lists, with
  the addresses and keys of Computers, what each App stored, the files it
  kept, its voice recordings, and the messages and files that were not sent yet. Its copies of Connect's and each App's
  screens go too.
- With more accounts on the device, only those signed out of are deleted, and
  the next one shows once that is done. Switching between them deletes nothing.
- When deleting takes longer than 10 seconds or fails, the User is signed out
  all the same and told that something is left.
- A sign-in that expired, or was ended from elsewhere, deletes the same: signed
  out means nothing is left. Being offline is not signed out, and deletes nothing.
- What was chosen for the device stays: the theme, reduce motion and haptics.
- What a clean-up did not get to is deleted the next time Connect opens.
- A Computer's address and key are stored as they are. Only Connect's own pages
  can read them, an App never can, since its frame has an origin of its own. A
  Computer makes a new key each time Connect starts on it.

## What was tried and left

- **Connect updated alone**: its Apps restarted with it on their old build, and then
  again as each was updated.
- **A tile for each App on one page of every Computer**, with a drawer behind each: the
  drawer held settings nobody found, and with one Computer the page was mostly frame.
- **One Update for Connect and every App, offered in each of them**: pressing it in
  one App restarted the others, and each place offered what belonged to another.

- **A model and thinking on each account, and one account used first**: three places to
  look for what a new chat starts with.
- **A button in the bar for the Apps of a chat**: few used it, and the bar has room for two.
  They are the last row under the models now.
- **Home folders on the screen**, to add one already used or to tell two apart: a name does that.
- **Everything a chat uses in one long list of pills**: nothing in it led. The Apps are one
  row under the models now, and open in their place.
- **A tick on the pill**: two small buttons beside each other, and what was accepted could
  not be seen.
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
