# A Fake App has a page, and is remembered

**Status:** accepted; what its page holds replaced by
[ADR 0019](./0019-a-fake-app-page-is-the-app-beside-its-panel.md); what is
remembered, and that nothing starts by itself, replaced by
[ADR 0020](./0020-a-fake-app-build-is-kept-until-removed.md). Replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

A Fake App is something to come back to: open it, control its tabs, look at its
Stories, change its code and build it again.

- **Each Fake App has a page**, `/fake-apps/<id>`, with its open tabs and its
  pictures. A tab of it opens there, at `/fake-apps/<id>/tabs/<name>`.
- **Folders that ran are remembered**: the last eight, with their names, in
  `~/.kestack/devtools/recent-fake-apps.json`. Nothing starts by itself.
- **One is rebuilt in place.** The old build serves until the new one is done,
  at the same id and URL. A build that fails leaves the old one running.
- **The server holds the pictures**, in the `FakeApp` Actor, with how far taking
  them has come. A phone and a desktop see the same, and closing a page does not
  stop them. A rebuilt app starts with none, since they would show old code.

## Considered Options

- **Remember the running apps and start them with DevTools**: rejected. It
  builds apps nobody asked for.
- **Keep the recent folders in the browser**: rejected. Each device would
  remember its own, and an agent's none.

## Consequences

- Replaces two parts of ADR 0017: "Nothing is kept", for the folders alone, and
  "Starting one that runs changes nothing", when `again` is asked for. Over MCP
  starting one that runs still changes nothing.
