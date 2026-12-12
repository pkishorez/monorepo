# Prompt Editor

`PromptEditor` is where a prompt is written, in the Composer's editor slot.
It is CodeMirror holding plain text, so a long draft types as quickly as a
short one: CodeMirror draws only the part in view. A trigger's character
typed at the start of a word opens a picker, and what is picked goes in as
a chip. Files pasted, dropped or attached go to `onFiles`. It knows nothing
of what the triggers offer or what is done with the files.

## The stand-in

CodeMirror is fetched once the page is up, once for every editor on the
page. Until then the Composer's plain textarea stands in. It is drawn the
same way, so nothing moves when CodeMirror takes over, and what was typed,
where the caret was and whether it had focus carry over. The editor is made
once CodeMirror is there; label, placeholder and disabled change in place
after that.

The editor has no box of its own. It sits in the Composer's box and takes
its type and colour from there. Its padding comes from `--prompt-x` and
`--prompt-y`, which its host sets and which follow the pointer. It grows to
12rem and then scrolls. Every colour is a token's variable, so a theme needs
nothing more.

## A form field

The form's data holds its text under `name`. A hidden field is given the
text only as the form is sent or its data is read, never on each key, so a
long draft costs nothing to type. A reset of the form empties it.

`autoFocus` works under a mouse only: on a touch screen focus would open
the keyboard over a page not yet read.

## Keys

Under a mouse, Enter sends and Shift+Enter starts a line. On a touch screen
Enter starts a line and the Send button sends. Cmd+Enter or Ctrl+Enter
always sends, as the Composer's textarea does. Sending is the form's
submit, and nothing is sent while an input method is composing.

## Chips

A chip's text stays in the document, so what is sent is what was written.
It is only drawn as a chip, which the caret steps over and Backspace takes
whole. Only a pick makes one: the same words typed or pasted stay plain
text. A chip whose text is changed or cut goes, and its text stays. A pick
is one step of the history, and a redo of it brings the chip back with its
text. A space follows a chip, and goes with it when the chip is dropped.

To the picker a chip reads as U+FFFC, so a trigger never matches inside
one, and a trigger right after a chip still opens.

## The picker

While the caret is in a word that starts with a trigger's character, the
picker shows just above the box the editor sits in, as wide as it. Typing
narrows the items, in their groups. ↑ and ↓ move, and so do Ctrl+N and
Ctrl+P on a Mac, as in its text fields. Enter or Tab picks, Escape closes,
and a tap or a click picks. A loader is called once typing pauses for
150ms, and aborted when typing goes on.

Its head names the list, counts what matches, and minimizes it to a bar
that stays above the box until it is opened again or the prompt is sent.
It stays while the editor has focus, whatever is pressed or scrolled
elsewhere.

It is drawn inside the box and placed by CSS alone, so it moves with the
box. A popup measured against the screen does not work on a phone: with
the keyboard up the screen is panned, and a measured popup landed under
the keyboard or above the screen. Only its height is measured: it may grow
up to the top of what the screen shows, at least 160px. iOS Safari pans the
screen for the keyboard, so the top of what shows is read from a fixed
probe plus the visual viewport's offset.

A control on the picker acts on a click, which a browser sends for a tap
and never for a finger that scrolled the list. Its mousedown is refused so
the caret stays in the editor. Its pointerdown is not, because WebKit sends
no click for a touch whose pointerdown was refused.

## Files

Files dragged over the editor wash it, and files dropped on it go to
`onFiles`. Dropped files it does not take are let go of, never read in as
text; a paste of files it does not take falls back to the text pasted with
them.

With `wholePage`, a paste or a drop anywhere on the page comes to the
editor too: files are handed on, and text goes in at its caret. A paste or
a drop into another field, such as a search box, stays that field's. These
are heard on the document before any element, so every way in is the same.

`PromptAttach` is the paperclip button. Its file input is emptied after
each pick, so the same file can be picked again.
