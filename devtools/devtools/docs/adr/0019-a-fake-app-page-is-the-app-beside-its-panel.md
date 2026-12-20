# A Fake App's page is the app beside its Panel

**Status:** accepted

A Fake App is opened to use it and play its Scenes, so its page shows the app
itself and the Kabuki Panel that drives it, not pictures of it.

- **The app is in a frame**, at its URL with `askingFor(url, id, { embedded:
  true })`: it dials DevTools as a Kabuki Session named `beside-<id>`, and draws
  no Panel of its own. That tab is the page's own, so Fake Apps does not count
  it or list it under Open now.
- **The Panel beside it is an open tab's page**, the `Tab` Actor for that name,
  open at Scenes. On a desktop it is on the left, resized by the line between
  them; on a phone it is a sheet over the app.
- **The page covers the whole window**, the Sidebar too.
- **Pictures are taken only for MCP and `devtools kabuki --shots`**, which save
  them in a folder. The page no longer shows them or takes them, and no longer
  lists the open tabs: Fake Apps lists every tab open now, each opening
  `/tabs/<name>`.

## Considered Options

- **Keep the pictures on the page, beside the frame**: rejected. Playing a Scene
  in the frame shows it live, and two ways to see one Scene is one too many.

## Consequences

- Replaces "Each Fake App has a page … with its open tabs and its pictures" of
  ADR 0018. `/fake-apps/<id>/tabs/<name>` is gone; an open tab of a Fake App is
  at `/tabs/<name>` like any other.
