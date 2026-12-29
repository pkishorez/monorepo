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

- It opens at the end, and stays there until the reader scrolls or sends:
  what is drawn late, such as a card or newer messages, never pushes the end
  out of view. It asks for older messages (`onOlder`) as the view nears the
  top.
- Only the messages within a screen or so of the view are drawn. The rest are
  room of the height they were measured at, or a guess, so thousands cost what
  a few do. The drawn run changes only every so often, never on every pixel of
  a scroll.
- The guess for an unmeasured message is the mean of the measured ones, so a
  page of older messages arrives about as tall as it will be. It changes only
  when messages come or go, never as a reply grows, so the room for thousands
  of unmeasured messages does not shift under the reader.
- Once the reader has scrolled, it follows only with `follow`: then,
  while the reader is at the end, a reply that grows keeps the end in view. Scrolled up more
  than 8px it stays put, and back at the end it follows again.
- Otherwise it never scrolls by itself. Where the reader is, is one anchor: the message
  at the top of the view and how far down it starts. The reader's scrolls set
  it; after anything else moves (a message drawn, measured or added, or the
  room under a sent one), the view is put back on the anchor.
- The browser's own keeping (`overflow-anchor`) is off: Safari has none, and
  two keepers fight.
- When the view grows, as when the composer under it gets shorter, the
  browser cuts the scroll to the new end. That move is not the reader's, so it
  does not move the anchor.
- The one move it makes: when the person sends (`pinned`), their message goes
  near the top with room under it, and the reply fills that room downward. A
  sent message not drawn yet is drawn first, then pinned.
