# Markdown

How the Markdown block draws text a person or a model wrote, and why. How to
use it is in [composition.md](../src/ui/composition.md).

## A block at a time

- Markdown is cut into its top-level blocks, and each is parsed and drawn on
  its own. Text growing at its end, as it streams, parses again only its last
  block, however long the whole is.
- Joining two blocks never changes how they read; cutting one may. So a cut is
  made only where a block surely starts: after a blank line outside a fenced
  code block, at a line flush with the left edge that cannot carry on what is
  above it, as a list's next item or a table's next row could.
- Text with link references, footnotes, or HTML that carries on past blank
  lines (a comment, a `<pre>`) reaches across blocks, so it is not cut at all.
- A fenced code block still open while it streams is one block with all that
  follows.
- The plugins and components are the same on every draw. A component made
  anew each time is a new kind of element to React, which would rebuild
  everything under it and highlight its code again from nothing. What a link
  click does, and whether a block is still arriving, reach them through
  context.
- What draws it may wrap each block (`block`) and leave its first ones out
  (`from`), as a list that draws only what is near the view does.

## What models write

- A model often writes a label, then on the next line `2. …`. In CommonMark
  an ordered list starting at anything but 1 cannot interrupt a paragraph, so
  its items would read as one run-on paragraph. `listsApart` puts a blank line
  before such an item, never inside a fenced code block or a list. Each line
  is decided by the lines above it only, so text growing at its end never
  changes how what came before reads.
- A list item a paragraph may run into is a bullet, or a number of at most
  three digits, so a year at a line's start is not taken for one.
- A paragraph of bold words alone, with a colon at most, is how a model writes
  a section's label. It is drawn as a small heading.

## Look

- It is drawn with Tailwind's typography plugin (`prose`), its colors and
  spacing set by the block.
- Colors are read from the theme's tokens, so a part of a page marked with
  another theme draws its Markdown in that one. Prose words sit a step below
  the ink, so bold, headings and links stand a step above them; what only
  marks, as a list's numbers and rules, is muted.
- A reading measure: 16px on a 27px line. Paragraphs sit further apart than
  lines, so each reads as one; a list's items nearer than paragraphs.
- Headings and labels go up a step or two in size, not in weight, and stand
  three times as far from what they end as from what they lead.
- A list hangs its markers in a gutter of its own, muted: a hollow ring, or a
  number of one width. Its words, wrapped or not, line up past it.
- Code in a line is the mono a step smaller, on a quiet chip, with no
  backticks drawn. A code block is the Code block, flush with the text's
  edge, highlighted once its block has finished arriving.
- A block's code always ends in a newline and inline code never holds one.
  That is how the two are told apart, since the `pre` around a block is
  dropped.

## Links and media

- A link that leaves the app opens in a new tab and tells the page nothing.
- With `file`, a link or a picture whose address is a path on a computer is
  drawn by the caller, which alone knows how to reach it. `isInline` says that
  it is in the middle of a sentence; links alone in a paragraph or in a list's
  item are not, so they have room for a row, and a bullet that holds only files
  has no marker.
- Pictures open in the Gallery. A picture whose address is a video's plays
  where it is.
