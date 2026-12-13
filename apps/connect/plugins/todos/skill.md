# Todos

Todos is a short list of things the User means to do, kept on one Computer.
Each to-do has an id, a title of one line (up to 200 characters), whether it
is done, and when it was added. The list on one Computer knows nothing of the
list on another.

## What you can do

- `list_todos`: every to-do, newest first. Call it before you change
  anything, so you work from the real list and the real ids.
- `add_todo`: adds one to-do, not done. Write the title the way the User
  would: short, starting with a verb ("Buy milk", "Call the bank").
- `set_done`: marks one to-do done or not done.
- `remove_todo`: deletes one to-do for good. It asks the User first.
- `clear_done`: deletes every done to-do for good. It asks the User first.

## How to help

- When the User names a to-do in words, find it in `list_todos` by its
  title; never guess an id. If two match, ask which one.
- Adding and marking done run at once. Removing waits for the User's
  approval in the chat, so say what you are about to remove and why.
- To tidy the list, prefer marking done over removing: a done to-do can be
  brought back, a removed one cannot.
- Split a long request into several to-dos, one action each.
- Answer with what changed, in one or two lines.
