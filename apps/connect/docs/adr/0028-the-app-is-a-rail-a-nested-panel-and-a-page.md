# The App is a rail, a nested panel and a page

The App is drawn as Discord draws itself, in web-platform's App Shell: a
**rail** of entries (Home, each Plugin, Settings at its foot), the current
entry's **Nested Panel** beside it, and the **Page** the route names. From
768px the three stand side by side. Below it the Page fills the screen, and
the rail with the Nested Panel is a drawer under it: a swipe right anywhere,
or the Page's sidebar button, moves the Page aside to show them; following a
link in the Nested Panel shuts it. Tapping another entry keeps it open while
that entry's panel swaps in.

The route alone decides what shows. The App reads which entry is current
from it, and every entry has a Nested Panel:

| Entry    | Nested Panel                             | Page, nothing picked | Page, something picked              |
| -------- | ---------------------------------------- | -------------------- | ----------------------------------- |
| Home     | the Computers, each with its Instances   | Home, a welcome      | a Computer, or an Instance's Status |
| a Plugin | the Plugin's own list, such as its chats | its placeholder      | the Plugin's page, such as a chat   |
| Settings | its sections                             | —                    | a section                           |

A Plugin UI hands the App two Views of its root page, `View` for the Page
and `Nested` for its panel, in `PluginUi.make`. Both draw one Instance, so
the list and the page share their state without telling each other
anything. The App places them; a Plugin never says where it is drawn, never
reads the screen's width, and never chooses between a push and a replace.
Every link is a push.

This replaces the stack of screens of
[ADR 0027](./0027-a-plugin-ui-is-pages-under-its-name.md)'s second half:
the history entry below drawn under the current one, a swipe that went
back, columns that stood beside the screens opened from them from 1024px,
and the App sidebar that turned into a rail beside a column. ADR 0027's
first half stands: a Plugin UI is pages under its name, mounted from one
list.

## Considered Options

- **The stack of screens, kept** (ADR 0027): rejected. Below 1024px depth
  was history; from 1024px it was hierarchy. Making one look like the other
  took a Router that kept the page below, screens that said they were a
  column, a guess from URLs at whether a column stood beside a screen, and
  Plugins that replaced the route instead of pushing when a column was on
  screen.
- **The path's last levels side by side, as many as fit**: rejected. One
  rule for every width, but every Plugin's pages would nest by meaning in
  the Router, and a phone still needed a stack and its swipe.
- **A sidebar per level, one swipe each**: rejected for one drawer holding
  both. Reaching another Plugin took two swipes, and a swipe meant
  something different depending on how many had come before.
- **A Plugin pushes its list into the sidebar from its page**: rejected
  for a `Nested` View in its definition. The App knows a Plugin has a list
  before its page draws, so nothing reports itself to the frame.

## Consequences

- `PluginUi.home` and every "Up" Message are gone: going elsewhere is the
  drawer. `PluginUi.make` takes `Nested`, and no `empty`: a Plugin's
  placeholder is its own Page.
- Kabuki's Router keeps no page below; that feature is removed.
- Settings is a page per section, `/settings/:section`.
- A Page changes its own layout with `@…/page:` container queries, never a
  viewport breakpoint.
