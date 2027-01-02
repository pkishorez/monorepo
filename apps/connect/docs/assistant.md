# The Assistant

A User asks in the **Assistant** tab, and an agent on one of their Computers does it,
with one of the [accounts](agents.md) there. It has the files and programs of that Computer, and works on when Connect is
closed on every device.

## Which Computer

- **It opens on the primary Computer**: the first one connected, until the User
  chooses another with **Always open on …**. Cloud keeps when each Computer was made
  primary, and the last one is. If it is removed, the one before it is primary again,
  and with none chosen, the one connected longest.
- **The name under the title switches.** Each Computer has chats of its own, and a new
  one lives on the Computer being looked at. Switching is not choosing another primary,
  and choosing one moves no chat.
- **A dot on the tab** says that a chat waits for an answer, on any Computer.
- **Away, its chats can be read**, from the copy on the device. What you say then, in a
  chat or to start one, and what you change, such as a chat's name, its model or a
  schedule, waits as “In queue” on the device, and is sent in order once the Computer is
  back. Only answering a question, a sign-in and stopping it need the Computer.

## A chat

- **It begins with the first message**, and is called after its first line until
  the User renames it.
- **It stays with its account.** Another account is another chat. When the account
  is removed, the chat can be read, and goes on once that account is added again.
- **A new chat starts with the first Favourite of its Computer**: a model of one of its
  accounts, and how it thinks. With none, it is the model its first account that is ready
  recommends. Favourites are kept in Cloud, in order, and each is of one Computer.
- **It keeps its own settings.** From then on only the User changes them, in the chat, and
  what becomes the first Favourite later is for new chats. A change counts from the next
  message, which then waits for the reply under way to end, as an agent can't change halfway.
- **What is said is written down on the device**, never on the Computer and never in Cloud:
  by the phone itself where it can, else by a small model in the page. Only the words are sent.
- **Which settings there are depends on the model**: how much it thinks, and a speed,
  each only where the model has a choice.
- **A model its account no longer offers is said, and never replaced quietly.** Nothing can be
  sent until the User picks another.
- **The agent runs in the User's home folder and asks for no permission.** It may still
  ask the User a question, and the chat is **Waiting** until it is answered, on any device.
- **Remove** can be undone. A removed chat is deleted when Connect next starts. When
  something it scheduled goes on, only its messages are, and its row stays until a new chat
  has taken over.

## The Apps of a chat

```
Claude ── the chat's key ──▶ Connect server /mcp/chats/<chat> ──▶ an App here
                                                              └─▶ Connect server /mcp of another Computer
```

- **Every chat may use every App on every Computer of the User**, and an App added later is
  there with the next message. One can be switched off for one chat, so what a chat keeps is
  what is off, never what is on.
- **An App that is off is not there for the agent**, from the next message on: none of its
  tools are listed, on any Computer, and the instructions do not name it. A call to one
  anyway is refused, and says who switched it off. Connect's own tools always stay.
- **Each chat has an address and a key of its own**, on this Computer only. The key
  is made from the secret of this run, so it ends when Connect stops, and an agent
  never sees a Computer's key.
- **Computers ask each other directly.** Cloud answers each check-in with the User's
  Computers, how to reach each and which Apps it has. The Connect server keeps that
  until the next one. Nothing an agent does with an App goes through Cloud.
- **When several Computers have the same App**, its tools take `onComputer`, as
  [for any AI](apps.md#7-how-an-ai-uses-an-app).
- **A Computer that does not answer is asked for anew once**: this one checks in
  again and tries the new address. Still nothing, and the agent hears that it is
  away. A call that broke off midway is never made again by Connect, as it may have
  been done.
- **An App that is still starting is waited for**, up to eight seconds, so an App just
  added is there for the first question.

### Making an App

An agent makes Apps as well as uses them, with three tools of Connect's own, for
[Local Apps](apps.md#9-an-app-from-a-folder) on the Computer of the chat.

| Tool         | What it does                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `local_apps` | Lists them: where the code is, how each is, and what is wrong.                                  |
| `add_app`    | Adds a new one, or one in a folder, once the User said yes. Answers when it runs.               |
| `reload_app` | Builds one again after a change. Answers when it runs, or with the errors, which it then fixes. |

It changes the code itself, with the file tools it has. Stopping and removing an App is the
User's.

### What waits for the User

Three things, each an **ask** the Assistant's Actor holds and never keeps on disk. The
agent's call stays open until the User answers on any device, and the chat is **Waiting**.

- **Anything an App calls a delete.** The agent writes the question itself, in
  `askFirst`, which every such tool must be given. Calls with the same question are
  asked once.
- **Anything to be scheduled.** The User sees what and when, and may choose another time
  with the yes.
- **Adding a Local App.** The card is the one **From a folder** ends in: its name, its folder and
  its Computer. Nothing is written before the yes, and after a no there is no trace.

An ask goes with the call that waits for it: when the chat is stopped, the agent stops
waiting or Connect restarts, nothing was done.

This covers the Apps of Connect. An agent also has the User's files and terminal,
and Connect asks nothing about those.

### A tool of Connect's own

Each group of them, such as `schedules`, is one file in each of these folders, with a line
in the list beside the folder, `own-tools.ts` or `own-tools.tsx`:

| Folder                                    | Holds                      |
| ----------------------------------------- | -------------------------- |
| the server's `http/for-agent/own-tools/`  | the tools and what they do |
| the chat's `shared/own-tools/`, in the UI | which answer is a card     |
| the chat's `view/own-tools/`, in the UI   | its cards, when it has any |

A tool that waits for a yes calls the Assistant's `ask` with a question of its own, which is
one more case of `ChatAsk` in the contracts. When a tool needs more than its description to be
used well, a line goes in the chat's `instructions.ts`.

What keeps the parts together:

- **Its name** goes in `OWN_TOOLS`, in the contracts. The chat does not build while it lacks
  one of them, and a test fails when the server offers any others.
- **Its card and its question** do not build until the chat draws them.
- **Each button of them** needs a Flow, in the Tabs' `flows/`: nothing else presses it.
  The agent there can say how its tool went, with `when: 'done'` and `when: 'refused'`.

## What an agent does

- **Its steps are one line**: how many, and how long. It counts up while the agent
  works and does not open: no command and no output is shown anywhere.
- **Pictures its steps gave back** are in one row under that line. A press opens the
  Gallery.
- **Another agent it asked is a row**: what it was asked, how it is and for how long.
  A press opens all it said and did, as a screen over the chat, and so does an agent it
  asked in turn. Back goes up one, to where that screen was left.
- **An agent asked again has a row for each time**: the newest counts from its new start,
  and the earlier ones keep how that call went. All open the same screen.
- **Time is only said when it is known**: none while the Computer is away, and after a
  restart it ends at the last thing the agent said or did.
- **Those screens are read from the chat's own records**, so they are live, and nothing
  more is loaded to open one.

## Files in a chat

```
uploads/
├── waiting/<file>/<name>        what is on its way, or not sent yet
└── chats/<chat>/<file>/<name>   what was sent, kept as long as its chat
```

- **The User adds files to a message, up to 2 GB each.** They go straight to the
  Computer, never through Cloud, over a connection of their own, so the chat never
  waits for them.
- **What is on the disk is what has arrived.** Nothing else counts it, so an upload goes
  on where it was after the connection dropped, Connect restarted or the disk was full.
- **A message is taken once all its files are there.** They move to the chat first and
  the message is kept after that, so a crash in between loses neither: sent again, it
  finds them, and no file is uploaded a second time.
- **The device keeps a file until it has arrived**, up to 256 MB, so an upload goes on after a
  reload or after iOS closed Connect. A larger one, or one in a private window, is only in
  memory: after a reload Connect asks for the same file, compares name, size and a hash of its
  two ends, and goes on where it was. When the file was changed since, it starts from zero, so
  two versions are never mixed.
- **A HEIC picture becomes a JPEG on the device** where its browser can read one, as Safari can.
  Anywhere else it goes as it is. When the device could not keep the JPEG, the User is asked to
  add the picture again: the original is never sent in its name.
- **A message with files is not in the line of changes yet.** That line does one change after
  another for a whole Computer, and a large file would hold up every chat. It waits in
  `messages-to-send`, and `actor-uploads` hands the first one of each chat to that line once its
  files are there. So does a message said behind one that waits.
- **Right before, it asks the Computer again whether each file is there.** One that waited too
  long was deleted, so it is uploaded anew, or asked for when this device no longer has it.
- **Cancel and the hand-over never happen both**, also with Connect open in two tabs: one lock
  for each message, on the device. The Computer takes each message once, by its id, whenever
  it comes again.
- **When its chat is gone, what waits in it comes back** to the field of a new chat: after the
  refused start of a chat is discarded, or when another device removed the chat.
- **The agent gets the path of each file**, in a list after what the User typed, and
  sees up to five pictures at once: PNG, JPEG, GIF and WebP of at most 3.75 MB and
  2000 pixels a side. A larger one it opens by its path. One that a provider refuses
  would break the chat for good, so Connect looks at the picture itself, never at its
  name, and hands over none that was cut off. The chat shows only what was typed, which
  is kept beside what the agent got.
- **A file that was never sent is deleted** 48 hours after its last part, and what
  was sent 48 hours after its chat was removed. Connect looks only after the Computer
  was awake for an hour without a break, so a device has time to come back first.
- **Messages carry no pictures, only where each is**, also those a tool gave back. A
  device asks for an address of what it shows, which ends after half a day or when
  Connect restarts.
- **The agent shows a file by its path**, written as a Markdown picture or link. A
  picture or a video shows in place, any other file is a row with its name and size, and
  one that is not there, or that this chat may not show, says “No longer there”. A path
  in plain words stays words.
- **Addresses are asked for together**, only for what is near the screen, and again once
  they end or Connect restarted. All of it is `shared/files.ts` and `view/files.tsx` of
  the chat.
- **An address opens one file.** It is signed with a secret of this run, and says
  nothing when it is wrong. Pictures, films, sound, PDF and text open in place;
  everything else, a page and an SVG included, is only ever downloaded.

## Cards

An agent shows up to ten things of an App as cards, instead of writing them out. Pressing
one opens the App on that thing.

- **The App says what is on a card**, once, in its contract: a title, a line and a picture,
  the first two cut short when they are long.
  Connect draws it, so Apps' cards look alike. How is in
  [what an App can do](apps.md#3-what-an-app-can-do).
- **The agent chooses which to show, never what they say.** It gives ids to the App's `show`
  tool, and the App answers from its own rows.
- **A card Connect draws keeps what was true when it was shown.** Its App has what is true now.
- **It opens on its own Computer.** An App that was showing another one switches to it, and
  stays there.
- **Gone or away, the App says so**, over its list: “This todo isn’t there any more”, or
  “This todo shows once Ada-Mini is back”. When the App runs on no Computer any more, its
  cards can be read and not pressed.

### Cards an App draws itself

Todos draws its own, so a todo is ticked in the chat.

- **The page comes from the App's server**, through the Connect server, and is kept while
  Connect is open. Until it is there, and while its Computer is away, Connect draws the
  things as any other cards.
- **It runs in a frame of its own**, with no address and no storage. All it can do is ask the
  tools of its own App, on the Computer the card is from: `Cards.Call` refuses any other.
- **It shows what is true now**: it asks again each time it is seen. The chat keeps what was
  shown first, and that is all the agent knows.
- **It stays small.** A tall one is cut, with **Show all**. One from two messages ago is a
  single line. Either opens the whole card over the chat.
- **Other chats draw it too**, such as Claude's, over Cloud's `/mcp` or the Computer's own.

### From a chat to an App, and back

- **A card is a link.** Pressing it goes to the App's own tab, on that thing. From there it is
  the App as its tab opens it.
- **Back stays in the App.** From a video it is the list of videos, never the chat: Back
  [goes up](addresses.md), so a swipe always shows what lies under the finger.
- **A tab keeps its place.** Pressing **Assistant** is the same chat, where it was left.
- **Only the User moves.** An agent adds, changes and shows things, and never opens an App.

## Scheduled

A chat can have things done later, once or on days of the week. The agent schedules them with
a tool of its own, beside those of the Apps, and the User pauses, changes or removes them on
their card in the chat, or by saying so. No page lists them.

- **Each is of a chat, and of the Computer of that chat.** Its answers land there, and it
  uses the account and settings of that chat.
- **It outlives its chat.** Once that chat is removed, the next run starts a new one with the
  same account and settings, and later runs land there. It ends only when it is removed itself.
- **Each time starts afresh.** The agent gets only the words that were scheduled and what it
  remembers, never the chat before. What the User writes next goes on from there.
- **The time is a time of day on that Computer**, so it stays 09:00 when the clocks change.
  A Computer taken to another time zone goes by the new one from the next time Connect
  starts.
- **Missed is done once.** A Computer that slept through three Mondays does it once when it
  wakes, and the chat says that it was late.
- **Never lost, never twice.** A run has an id made of its schedule and its time. The next time
  is kept only once the chat has kept that run, and a chat takes the same run once. So after a
  crash in between, it is handed over again and changes nothing.
- **One cut short is not begun again.** The chat says that Connect restarted, as for any
  message.
- **One at a time.** While its last run still waits for its chat, the next waits too. Pausing
  or removing it drops a run that has not begun.

## What it remembers

Short sentences the User asked it to keep in mind, one list for each Computer. Every chat there
starts with them, and an open chat hears of a change with its next message. The agent adds and
forgets them when the User says so in a chat, and its card there forgets one too, with Undo. No
page lists them.

## What Connect keeps

In `connect.sqlite`, in Connect's folder on that Computer: a row for each chat, each thing scheduled and each thing remembered, and
the messages of each chat, exactly as the agent said them. What is shown is worked out from those, never kept.

- A prompt is kept before it is handed over, so one asked just before a crash is
  asked again when Connect starts. A crash in the moment between handing it over and
  keeping that can ask it twice; it is never lost.
- What an agent was in the middle of when Connect stopped is not: the chat says so, and
  goes on from there with the next message.
- When something cannot be kept, such as on a full disk, the agent stops and the
  chat says why.

### Changing what is kept

The table is `connect/server/src/db/`, and only `services/assistant-data/` reads or writes it.
What a User has must open in every later release, so:

- **Never edit a version of a record that was released.** Add the next one with `.evolve(…)`,
  which says how an older row becomes a new one.
- **`table.test.ts` compares the table with its committed snapshot**, on every pull request, and
  fails on a change that would leave stored rows unreadable.
- **`upgrade.test.ts` updates from what production runs now to this build**, on every pull
  request, and looks for what was kept before.
- **The file is safe even then.** It holds its own snapshot. A build that does not fit it is
  refused before anything is written: the Assistant says so, and the rest of Connect goes on.

A device asks for what came after the last message it has. The chats and their messages come
separately, so a chat goes on listing the last prompt its agent took: the screen shows
it until its message is there, and never both.
