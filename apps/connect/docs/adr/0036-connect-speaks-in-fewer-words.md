# Connect speaks in fewer words

Connect had grown about sixty words, several for code that no longer
existed, and a newcomer could not tell an Instance from a Plugin or a
Package from a Release. We cut it to one word per thing
([CONTEXT.md](../../CONTEXT.md)): the **CLI** (still run as `ke-connect`),
**Cloud**, the **Hub** (the web UI, was the App), **Plugin**, **Collection**,
**Version** (was Release and Package), **Version Log**, **Plugin UI**,
**Status** (was Plugin Status and Status Line) and **Minimum CLI**. The
Heartbeat keeps its name and loses Report; the Reach API and `/rpc/app` are
both just the Cloud API.

The rename lands in the breaking change to `@kestack/connect` that is not
released yet, so it needs no new Minimum CLI.

## Considered Options

- **Call a Plugin an App**: rejected. The monorepo already calls
  `apps/connect` an app, and the web UI would then need a third name.
  "Plugin" stays; the monorepo's own native Plugins are Shell Plugins in
  the root glossary.
- **Check-in for the Heartbeat**: rejected; Heartbeat is known and says what
  it is.
- **Browser for the Device**: rejected. The Hub also runs in a Shell on a
  phone or desktop, which is a Device but not a browser.
