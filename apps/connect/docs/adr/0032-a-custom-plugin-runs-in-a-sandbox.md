# A Custom Plugin runs from its Computer's folder, its page in a sandbox

> **Status:** replaced by [ADR 0039](./0039-a-plugin-ui-is-on-its-own-subdomain.md).
>
> **Status:** partly replaced by [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md). The `custom` folder,
> `Customs`, `CustomPage` and `/custom/<computer>/<plugin>` are gone: a
> Computer's own Plugin is a Package in its Computer registry, run as
> `<name>/default`, listed by the App from that registry and drawn by
> PluginHost at `/plugins/<name>?on=<computer>`. The Sandbox, its two ports
> and the Sandbox API stand, for every such Plugin the User has not
> Trusted.

A User may make Plugins for themselves, by hand or with an agent: Custom
Plugins. One is a folder with three files, `manifest.json`, `plugin.mjs`
and `ui.html`, in its Computer's `custom` folder, and `ke-connect` runs it
as one more Instance within a few seconds of it appearing. Its server is a
Plugin Server like any other, built with the same kit; its page is one
self-contained HTML file, whatever it was built with. This closes what
[ADR 0027](./0027-a-plugin-ui-is-pages-under-its-name.md) put off, Plugin
UIs loaded at run time, and narrows
[ADR 0001](./0001-in-house-plugins-built-into-the-connect-app.md): Plugins
built into the App are still all ours, but a User's own Plugin is no longer
impossible.

- **Local to its Computer.** `ke-connect` reads `<computer folder>/custom/`
  every three seconds and runs each Custom Plugin as `custom-<name>/default`
  on the Process Runner, its `plugin.mjs` its Release, named by its sha256.
  Its Status is never in a Report: Connect Cloud learns nothing of it. The
  Computer API lists them with `Customs`, a stream, and gives a page with
  `CustomPage`.
- **A page in a sandbox.** The App draws a Custom Plugin at
  `/custom/<computer>/<plugin>`, with its own path in `?at=`, as an
  `<iframe sandbox="allow-scripts allow-forms" srcdoc>`: an opaque origin,
  with no cookies, no storage, no access to the App, no popups and no top
  navigation. The App puts a Content Security Policy before the page,
  `connect-src 'none'` and no outside script, image or font, so the page
  reaches nothing but the App.
- **Two ports, one Effect RPC each.** The page finds a random token the App
  put in it and says hello to its parent; the App answers with two
  `MessagePort`s. On the first it serves the Sandbox API: the page's place
  and the theme as a stream, navigating, a toast, a question asked in the
  App's own dialog, copying and opening a web address. On the second it
  relays the page's calls to the Custom Plugin's own server through
  rpc-toolkit's message-port `relay`, unread, adding the Key on the way. The
  page never holds a Key, the tunnel's address or the Account.
- **Stateless.** What a Custom Plugin keeps, it keeps on its server, which
  pushes every change to every open page. The page has no storage of its
  own and works only while its Computer can be reached.

## Considered Options

- **The page in the App's own origin**, loaded as a module or into a
  Shadow DOM: rejected. Its code could read every Computer's Key and the
  App's storage, and rewrite the App's cached files.
- **The page on the tunnel's own address**: rejected. The address changes
  on every restart, so nothing can be kept or installed, and the page would
  share an origin with `ke-connect`'s own `/rpc`.
- **A subdomain per Custom Plugin**, a real origin with its own storage and
  service worker: put off. It needs its own sign-in for each origin and a
  proxy in Connect Cloud; a sandboxed page needs neither.
- **A page described in JSON, drawn by the App**: rejected. Safest of all,
  but a Custom Plugin could only be what the format knows.
- **The App checking each call against the Plugin's schema**: rejected for
  now. The Plugin Server checks every call it is sent, and the relay sends
  only to that one Instance.

## Consequences

- A Custom Plugin's server runs as the User on their Computer, with what
  their account can do. Docker for Custom Plugins is a later step.
- A page can't keep anything offline and can't reach the web itself: its
  server does that for it.
- The App's swipe Back does not reach into the page; the page's own back
  button navigates through the Sandbox API, and the browser's Back works
  because every page is a URL.
- Fake mode runs `notes`, `board` and `habits` from `apps/connect/plugins/`
  on every fake Computer, each served over a `MessageChannel` with JSON
  encoding, so the relay is the same one real mode uses.
