---
'@kestack/devtools': patch
---

A Fake App's page is now the app itself beside its Panel.

- On a desktop the page covers the window, with no header: ← above the Panel on the left, open at Scenes, and the app's browser window filling the right, resized by the line between them. The window's bar has **Reload**, the path the app is at now, its size and **Rebuild**; Open in a tab and Copy folder are behind the "⋯". Beside ← are the app's name and where it lives.
- The size menu sets the window to Phone (390×844), Tablet (768×1024), Laptop (1280×800) or Fit, made smaller when it does not fit, and the window is centred in its column. Any edge or corner sizes it by hand, both sides moving, between 320×480 and the column.
- **Rebuild** keeps its width while it builds, a spinner for its icon and a line along the bar's bottom edge; the old build stays, dimmed, until the new one fades in. A failure turns the line red and the button to **Try again**, the reason in a popover. Nothing on the page moves.
- An open tab's page shows a spinner until DevTools hears the tab, not "closed".
- On a phone a slim bar holds ←, the app's name, Rebuild, ⋯ and **Panel**, and the app fills the screen under it; **Panel** opens the Panel as a sheet, with no title, closed by × or a drag down. The sheet takes taps and drags: it was drawn inside the floating buttons' row, which let no pointer through.
- The page no longer shows or takes screenshots, and no longer lists the app's open tabs. `kabuki_take_shots` and `devtools kabuki --shots` still take them. The server keeps no pictures: `/shots/<id>/<size>/<scene>.png` and the `WatchShots`, `BeginShots` and `EndShots` RPCs are gone.
- The app in the page dials DevTools as the session `beside-<id>`. It is not counted as a tab open, nor listed under **Open now**.
- **Open now** lists every tab open, of a Fake App or not, each opening its page at `/tabs/<name>`; `/fake-apps/<id>/tabs/<name>` is gone.
- An open tab's page opens at Scenes; an app not in fake mode shows Inside alone.
