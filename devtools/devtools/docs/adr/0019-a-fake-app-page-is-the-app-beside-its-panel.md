# A Fake App's page is the app beside its Panel

**Status:** accepted. Replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

A Fake App is opened to use it and play its Scenes, so its page shows the app
itself and the Kabuki Panel that drives it, not pictures of it.

- **The app is in a frame**, at its URL with `askingFor(url, id, { embedded:
  true })`: it dials DevTools as a Kabuki Session named `beside-<id>`, and draws
  no Panel of its own. That tab is the page's own, so Fake Apps does not count
  it or list it under Open now.
- **The Panel beside it is an open tab's page**, the `Tab` Actor for that name,
  open at Scenes. On a desktop it is on the left, resized by the line between
  them; on a phone it is a sheet over the app.
- **The page covers the whole window**, the Sidebar too, with no header: ←
  sits above the Panel, and the app's window fills the
  right, its bar holding what acts on the app: Reload, the address, the size,
  Rebuild, and Open in a tab and Copy folder behind the "⋯". Its name and
  where it lives are beside ←.
- **An app with no build is built as its page opens**, shown as a rebuild is,
  with **Building <name>…** in the window until the app fades in.
- **The window is centred in its column**, as a browser's device mode is, and
  sized by a size it is set to, Phone, Tablet, Laptop or Fit, or by any edge
  or corner. A drag moves the held edge with the pointer and the one across
  from it as far, between 320×480 and the column, and never past either.
- **A build never moves the page.** Rebuild keeps its width, its icon turning
  to a spinner; a line along the bar's bottom edge shows the build going on,
  or turns red when it fails, with the reason one tap away. The old build
  shows, dimmed, until the new one fades in.
- **Pictures are taken only for MCP and `devtools kabuki --shots`**, which save
  them in a folder. The page no longer shows them or takes them, and no longer
  lists the open tabs: Fake Apps lists every tab open now, each opening
  `/tabs/<name>`.

## Considered Options

- **Size the window with `@kestack/use-gesture`**: rejected. It follows touch
  and pen only, never a mouse, and the edges are for a mouse. Each edge
  captures its pointer itself, and a pure function turns the pointer's total
  move from the press into the size.
- **Size it with resizable panels around it**: tried and rejected. Panels move
  one edge at a time, so a centred window resized by half the drag, and
  past its smallest size grew back from the other side.

- **Keep the pictures on the page, beside the frame**: rejected. Playing a Scene
  in the frame shows it live, and two ways to see one Scene is one too many.

## Consequences

- Replaces "Each Fake App has a page … with its open tabs and its pictures" of
  ADR 0018. `/fake-apps/<id>/tabs/<name>` is gone; an open tab of a Fake App is
  at `/tabs/<name>` like any other.
