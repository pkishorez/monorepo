# Code and Diff

How the Code block draws source and changes, and why. How to use it is in
[composition.md](../src/ui/composition.md).

## Highlighting

- Words are cut and classed by Lezer, the parser CodeMirror reads code with.
  A language is found by its name, an alias, an extension or a file's name,
  from CodeMirror's list of the languages it knows.
- A language's parser is fetched the first time code in it is drawn, once. A
  language that fails to load, or one not known, leaves its code plain.
- Code is drawn plain first, and highlighted once it comes within 400px of
  the screen and has finished arriving. So code scrolled past is never parsed,
  and code still streaming is parsed once, at its end. Once highlighted it
  stays so while its text stays the same.
- Text past `MOST` stays plain: parsing it would hold the page.
- One newline at the end of the source ends its last line; it is not a line of
  its own.

## Look

- Source is set in the mono at 13px on a 22px line, in a quiet filled box. A
  long line scrolls sideways inside the box, never wraps.
- The colors are GitHub's, as code on the web most often reads: a pair per
  kind of word, picked by the color scheme the theme sets (`light-dark()`),
  never by `dark:`. The palette is set once, on the box, as variables its
  words read. A word with no class drawn for its tag keeps the text's color.
- The copy button sits at the box's top end, outside what scrolls, so it
  stays put as a long line moves, on the box's fill so code doesn't show
  through. It shows on pointing at the box or on focus, and always on a touch
  screen, which can't point.
- Code and Diff share the box. A Diff draws what a change adds on a green wash
  and what it takes away on a red one, from the same palette.

## Diff

- A Diff is made from the text before and after, as an edit gives them, or
  read from a unified patch, as `git diff` writes it.
- The text before and the text after are each highlighted whole, so a line
  reads in its context. A removed line takes its words from the text before,
  every other line from the text after.
- Unchanged lines far from any change are left out, and a gap between hunks
  says so.
- Lines the two texts share at their start and end are equal, so only what
  lies between is compared, by its longest common run.
- Past 4,000,000 cells (lines before times lines after) the comparison gives
  up: everything before is removed and everything after added, as comparing
  would hold the page.
- In a patch, a blank line inside a hunk is an unchanged line whose leading
  space was trimmed, as editors and chat tools often do.
