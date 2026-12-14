# A Plugin UI lives on its own subdomain, and the Hub frames it

> **Status:** replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). Plugin UIs no longer run on `<plugin>-plugin.<zone>` subdomains; they run only inside Hub frames over `contracts/host`.

> **Prior status:** partly replaced by [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md). Each Plugin UI keeps its own subdomain and the Hub's iframe, but its files come from a Computer through the one Worker, and there is no Plugin key and no owner tag in its host.

> Replaces the component mode, iframe mode and Sandbox of
> [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
> and [ADR 0032](./0032-a-custom-plugin-runs-in-a-sandbox.md).

Each Plugin UI is served on its own subdomain, `<plugin>-plugin.<zone>`, or
`<plugin>--<user tag>-plugin.<zone>` for one the User Uploaded, so it has
its own storage, service worker and caches, and opens alone or installed as
its own app. The Hub shows it in the Plugin's tab, in an iframe. It loads
its code from the Collection by the Version's hash and asks the Cloud API
where its Plugin runs and for a Plugin key; it never holds a Computer's Key.

A Plugin UI's origin shares the Hub's site and its sign-in cookie, so the
Cloud API refuses the Hub's own calls from any Plugin UI origin: otherwise
any Plugin could act as the User.

## Considered Options

- **Draw official pages in the Hub's own page**: rejected. Their code could
  read every Key and the Hub's storage, and no page could open alone.
- **A sandboxed iframe with no origin**: rejected. It has no storage of its
  own, so a page could keep nothing offline.
