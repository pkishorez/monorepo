A component's page says what one piece is; this says how pieces make a
whole, so a screen built from them looks designed even when nobody
designed it. It is `src/ui/composition.md` in web-platform, and the docs
site shows it as the Composition page.

Add a principle when a screen settles one; change one only by writing
down what replaced it, and why.

## Building a screen

Work in this order, whatever the screen is: a to-do list, a settings
page, a chat.

1. **Start from the job.** Write down what a person comes to the screen
   to do, and the one action that does it. That action is the screen's
   primary button.
2. **Split it into regions.** Each region does one thing: a list, a form,
   a toolbar, a header. A region that does two things is two regions.
3. **Fill each region with components.** Pick the component for each
   need. If none fits, the UI is missing one: add it, don't draw around
   it.
4. **Space by how things belong.** Parts of one thing sit close, things
   in a row further apart, regions furthest.
5. **Check it under a thumb, then under a mouse.** At phone width with
   touch, then at desktop width with a mouse.

## Principles

- **Build from components.** A button is `Button`, never a styled
  `<button>`. Plain elements and classes are for layout only: rows,
  stacks, grids and the gaps between.
- **The parent places, the component draws.** A component never sets its
  own margin, width or position. Whatever holds it does, through
  `className`, so a component fits anywhere.
- **One primary action per region.** Weight comes from variants, never
  from a color or a size picked for one screen. When everything is
  primary, nothing is.
- **Space by relationship.** About 8px (`gap-2`) between parts of one
  thing, such as a label and its field; 16px (`gap-4`) between items;
  24 to 32px (`gap-6`, `gap-8`) between regions. One gap for everything
  melts a screen into a block.
- **Density follows the pointer; layout follows the width.** Components
  grow for a thumb and tighten for a mouse on their own, with
  `pointer-fine:`. Whether things sit in a row or a stack depends on the
  room there is, with a width breakpoint such as `sm:`.
- **Touch first.** Every screen works by thumb before it gets denser for
  a mouse: targets at least 44px, nothing reachable only by hover, and
  the main action within reach of a thumb.
- **Name a role, not a style.** Text is `text-body`, a color is a token, a
  button is a variant. A one-off value means the UI is missing something.

## Button

- **The primary button comes last.** In a row, people read toward it, so
  it sits at the end. On a narrow screen the same buttons stack full
  width, and the primary one lands at the bottom, nearest the thumb:

  ```tsx
  <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
    <Button variant="secondary">Cancel</Button>
    <Button onClick={save}>Save changes</Button>
  </div>
  ```

- **A label is a verb and its object:** "Save changes", "Delete project".
  Never "OK", "Yes" or "Submit": the label alone should say what
  happens.
- **Return the Promise.** An async `onClick` returns its Promise, and the
  button shows it is pending and ignores presses until it settles. Never
  keep a loading flag of your own for it.
- **Destructive actions ask first.** A `destructive` button opens a
  confirmation, and the button that confirms repeats the verb: "Delete
  project", not "Confirm".
- **An icon alone needs a name.** A `size="icon"` button takes an
  `aria-label`, and is usually `ghost` where several sit together, as in
  a toolbar.
- **Going somewhere is a link.** A button that opens another page renders
  an `<a>` through `render`, so it can open in a new tab:
  `<Button render={<a href="/settings" />}>Settings</Button>`.
