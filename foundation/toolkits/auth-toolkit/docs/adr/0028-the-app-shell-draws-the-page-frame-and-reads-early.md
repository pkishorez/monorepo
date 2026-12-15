# 28. The App Shell draws the page's frame, and its read starts early

Date: 2026-12-15

## Status

Accepted. Builds on [ADR 0027](./0027-the-pages-are-a-static-app-that-reads-the-pages-api.md).
Replaced by [ADR 0030](./0030-a-page-reads-only-once-its-code-runs.md) in the
read that starts in the head; the frame and the Brand in the Shell still hold.

## Context

Under ADR 0027 the App Shell had an empty `#root`. A first visit on a slow
phone painted nothing until the code had loaded and booted, then the
placeholder, then the page one request later: `/login` first painted at
2.6 s on a throttled phone, where the server-drawn page had painted at 1.3 s.

## Decision

- **The Shell holds every page's placeholder.** Start's `loading` draws, for
  each page, the frame and placeholder the page itself draws while it reads
  the Pages API. A small script inline in `#root` keeps the one for the
  browser's path and drops the rest before the first paint. When the app
  boots it draws the same placeholder over it, so nothing moves.
- **The Worker puts the Brand in the Shell.** The Brand is the deployment's
  config, not the build's, so the Worker adds it to the Shell's head as JSON
  in `<script type="application/json" id="auth-brand">`, escaped so it never
  closes the script. The inline script writes it into the header and the
  title as text; the pages read it until the Pages API answers. The Shell is
  still the same for every visitor of one deployment, so every header it had
  is kept.
- **The page's read starts in the head.** A script before the styles starts
  the Pages API GET for the opened path, with the same URL, credentials and
  `no-store` the page uses, and the page's first read takes it when the URL
  matches. The first read drops it either way, so a later read never gets an
  old answer. A `preload` link is not used: a browser may not hand it to a
  `fetch` with other headers or cache mode, and it would load twice.

## Consequences

- A first visit paints the frame, the Brand and the placeholder as soon as
  the Shell and its styles arrive, before any code runs.
- The page's data usually arrives while the code still loads.
- From source (`vite dev`) the Shell has no Brand: the header stays empty
  until the Pages API answers.
