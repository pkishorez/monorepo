# Pages reload into a new Version by themselves, and each app installs on its own

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). The Hub still reloads into a new build on its own; per-Plugin standalone PWA installs, manifests and door shells are removed.

Connect never asks before taking a new build. The Hub and every Plugin
page reload into it as soon as it is ready, with no prompt and no button.
Each Plugin door is also an installable app of its own.

**The Hub.** Its service worker downloads a new build and keeps it waiting.
The Hub's Document passes `prompts: { update: 'reload' }` to the Web
Platform, which activates the waiting worker as soon as it is ready, and
every open page reloads into it. Settings → Version only says which build
runs and whether a newer one is downloading, reloading, or waiting for the
next start.

**A Plugin page.** The door names the Version it serves the UI of in two
places: `ui` in its `/connect/computers` answer, and `x-connect-version` on
each UI file. Both name the online Computer with the newest Version, the
one `/ui/*` comes from. The page's shell, which is Cloud's, reads the
Version of the `ui.mjs` it loaded from the service worker's kept copy. It
asks `/connect/computers` once a minute, on `online` and when the page is
shown again. When the Version served differs, it fetches `ui.mjs` and
`ui.css` again, checks the bundle is that Version, and reloads. It does this
inside the Hub's frame and opened on its own alike. Because the shell does
it, every published bundle gets it, whichever kit it was built with.

**Never in a loop, never offline.** A page reloads at most once per new
build or Version in a tab session, kept in `sessionStorage`. If it comes
back still on the old one (the Hub's waiting worker never activated, or the
Plugin's newest Computer went away), it keeps running and warns in the
console. A page that cannot keep that record never reloads by itself.
Offline, or while the door cannot say what it serves, nothing reloads.

**Install.** Every door serves `/connect/manifest.webmanifest` (`start_url`
and `scope` `/`, `display: standalone`, the Hub's colours), linked from its
shell with the Apple Home Screen tags and `apple-touch-icon`. Its icons are
drawn by Cloud at `/connect/icon.svg` and `/connect/icon-{192,512}.png`,
`/connect/icon-maskable-512.png` and `/connect/apple-touch-icon.png`: the
first letter of the Plugin's name on a tile. Installed, the page signs in
through the door's usual redirect and opens offline from its kept copy, as
in the frame.

## Considered options

- **Keep the prompt.** It showed again on every load while a worker waited,
  which on an iPhone Home Screen app is every open. Rejected by the user.
- **Reload from the kit.** Only bundles built with a newer kit would do it.
  The shell is Cloud's, so it covers every bundle.
- **Icons from the Plugin's `icon.svg`.** The icon lives on the User's
  Computers and reaches the door only for a signed-in User, but a browser
  fetches manifest icons without the cookie, and one Plugin name may be a
  different Plugin for another User. Cloud keeps no Plugin files, so it
  draws an icon from the name alone.

## Consequences

- No new line and no new caller: the manifest and icons are static routes
  on the door that read nothing of any User. The manifest names the
  Plugin's reported title only for a request that is signed in, and its
  name titled otherwise. They answer even while the sign-in service is
  down. `mayCall` is unchanged.
- `DoorSession` gains the optional `ui`; older kits ignore it.
- The door's service worker keeps only a navigation to `/` that answers
  HTML as its page, so no other navigation replaces it, and it keeps the
  page and UI files as it installs, so a first visit already opens offline.
  Every navigation the network fails falls back to the kept page.
- A Plugin's own `icon.svg` stays its page's favicon.
