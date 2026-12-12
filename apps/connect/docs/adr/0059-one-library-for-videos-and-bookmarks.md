# One Library for videos and bookmarks

Video and Bookmarks were two Plugins that saved links. The same link could be
in both, each had its own list for each Computer, and neither said what to do
with a link once it was saved: both only grew.

**One Plugin, Library, replaces both.** An item is a video or a bookmark, told
from its link and changed by hand when the guess is wrong.

**An item is in one of two places.** Up next is what to watch or read now. The
Vault is what is worth keeping. Done moves it from the first to the second and
into its folder or Unsorted, asking nothing; a toast offers the folder. A video that ends is done by itself, with
Undo.

**A folder is only a name on an item.** There is no folder record, no nesting
and no order, so nothing has to be kept in step between Computers: one name on
two Computers, whatever its capitals, is one folder. An item has one folder or
none, and keeps it while it is in Up next.

**Every Computer shows together.** The app merges what each Computer keeps,
and can show one alone. What a Computer that is away keeps is dimmed, not
hidden, so the list never changes shape.

**A video is trimmed and summed up unless told otherwise.** The other choice is
only to download it. The original always stays.

Neither Plugin was ever released, so their code is gone and Library starts at
its first Version, with its own table.

## Considered options

- **Nested folders, or tags**: rejected. Both need a screen of their own to
  look after, and one name on each item answers "where did I put it".
- **A folder record on each Computer**: rejected. Two Computers that were never
  online together would disagree about it, and a Plugin on one cannot fix the
  other.
- **One list with filters, and no Vault**: rejected. What to watch now is lost
  among what is kept.
- **Two Plugins that call each other**: rejected. No Plugin calls another (ADR 0043).

## Consequences

- Renaming a folder asks each Computer to rename its own. One that is away
  keeps the old name, which the app says before it renames.
- An empty folder is gone; there is nothing to delete.
- Moving an item to another Computer is not offered: save its link there.
