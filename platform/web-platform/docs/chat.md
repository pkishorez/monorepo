# Chat

How the Chat block's parts behave, and why. How to use them is in
[composition.md](../src/ui/composition.md).

## Message

- `Activity` is one quiet line under a reply, saying what is happening now
  in a few words, such as the tool in use. Its dot breathes; under reduced
  motion it holds still. With `since`, how long it has been counts up after
  it; a screen reader hears only the words, or it would speak every second.
  There is only ever one: a row of states is noise.
- What the person said is a bubble at the end of the line, in the words they
  typed. A reply is open text at a reading measure, holding whatever the
  caller draws: Markdown, a tool's line, `Writing`, `MessageActions`.
- The bubble is never wider than 80% or 36rem.

## What a reply holds

- **`Steps`** is one line for everything done between two things a reply says:
  "5 steps · 1m 20s". It does not open. The time counts up in place, in digits
  of one width, until `until` is given. Under a second it says no time,
  and neither while `since` is null, as when nobody knows if it goes on.
- **`AgentRow`** is another agent that helps: what it does, a dot and a word
  for how it is, and how long it has worked. A press opens what it did, where
  `AgentState` says the same under its name.
- **`Media`** is a picture or a video in a frame that has its size before it
  loads, so nothing moves when it does. One in the text is 3 by 2 and shows
  the whole picture; one in a `MediaRow` is a square. Put those in the text in a
  `Gallery`; a `MediaRow` is one. A video in the text plays where it is. It
  asks only for its first frame, at `#t=0.001`, as Safari draws none without.
  It pauses once it is scrolled away, hidden, or under another screen of a
  Stack or Trail, and goes on in picture in picture. One with `isBroken` keeps
  its frame, which then opens the file.
- **`FileRow`** is any other file: its name and size, and a press that opens it
  in a new tab. **`FileLink`** is the same in the middle of a sentence.
- What is not there any more says so in the same room, and is no button.

## Composer

- Sending is the form's submit, so the composer knows nothing of what is
  sent. `ComposerTextarea` submits on Enter; another editor calls
  `sendForm(form)`.
- `sendForm` dispatches a `submit` event rather than calling
  `requestSubmit()`, because an app page runs in a frame sandboxed without
  `allow-forms`, where the browser drops `requestSubmit()` before any handler
  runs. So Send skips the browser's constraint validation (`required`,
  `pattern` and the like never stop it) and the event has no `submitter`: a
  `submit` handler checks what it needs itself and never reads which button
  sent.
- Send is quiet while a plain editor is empty and nothing is attached: a
  press would do nothing, so it does not ask for one.
- Under a mouse, Enter sends and Shift+Enter starts a line. On a touch screen
  Enter starts a line and the Send button sends, because a phone's keyboard
  has no Shift+Enter. Cmd or Ctrl+Enter always sends.
- On a touch screen, sending lets go of the field, so the keyboard goes down
  and the reply can be read. Under a mouse the field keeps focus, ready for
  the next message.
- With neither chips nor attachments the editor and the button share one
  line.
- `ComposerTextarea` has no box of its own, as the composer is the box. It
  grows with what is typed to 12rem, then scrolls.

## Transcript

**One thing holds the view: the end of the chat, or the message being read.**
Whatever is drawn, measured or added, the view is put back on it. The rule is
in `hold.ts`, with no screen in it, and `keeper.ts` carries it out.

- It opens at the end, and follows what arrives there. It asks for older
  messages (`onOlder`) as the view nears the top.
- **Any scroll that is not its own takes the hold**: a finger, a wheel, a key,
  a selection dragged past the edge, find in page, a screen reader. The message
  at the top of the view then holds it. One move up lets go of the end, however
  small, and only a move down to within 8px of it takes the end again.
- **The one exception is a glide**, and the 250ms after it or after the last
  scroll put back: an iPhone's momentum sends scrolls long after the finger
  left, and they are put back. A touch, a wheel, the scrollbar or a scroll key
  ends both at once.
- **The view moves by itself twice**, and glides there: to the end when the
  button is pressed, and to a message just sent (`pinned`), which comes to rest
  in the middle with room under it. The reply fills that room, then is
  followed. What is far is jumped near first, and only the last screen glides.
  A touch stops a glide where it is. With motion reduced nothing glides.
- The button shows once the end is out of view, with a dot when something new
  came below since.
- **An iPhone's momentum ignores a `scrollTop` that is set.** Taking
  `overflow-y` away for two frames stops it, which the button does when the
  view was still moving under momentum (`momentum.ts`).
- While a finger is down, and until a scroll has rested for 120ms, updates do
  not set `scrollTop`, as that would stop the momentum. What changes height
  above is taken up by a margin, and settled after. At the end, the view then
  glides to what came meanwhile.
- Each drawn message is observed, so one that changes height by itself, such as
  a picture that loads, moves nothing either.
- Only the messages within a screen or so of the view are drawn. The rest are
  room of the height they were measured at, or a guess, so thousands cost what
  a few do. The drawn run changes only every so often, never on every pixel of
  a scroll.
- **`keeps`** says which messages are slow to come back, such as one with a
  page in a frame. They stay loaded, hidden, for three screens, and further
  away they go too, their height kept.
- The guess for an unmeasured message is the mean of the first ones measured,
  and never changes, so nothing moves for a better guess.
- Heights are remembered with an `id` also after the Transcript is gone, for the
  last 30, so coming back to a chat moves nothing. After a change of width they
  are guesses until each message is drawn again.
- The space above a message may depend on the one before it, so the first of
  the drawn ones is never measured: its neighbour is not there. It stands on
  the bottom of its room, where being wrong is out of view.
- The list always has its full height as a minimum, so it is never shorter
  while messages are swapped, and the browser never cuts the scroll for it.
- The browser's own keeping (`overflow-anchor`) is off: Safari has none, and
  two keepers fight.
- When the view grows, as when the composer under it gets shorter, the
  browser cuts the scroll to the new end. That move is not the person's, so it
  lets go of nothing.
