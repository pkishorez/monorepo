# 29. The pages read through Replica, and are a PWA

Date: 2026-12-15

## Status

Accepted. Builds on [ADR 0027](./0027-the-pages-are-a-static-app-that-reads-the-pages-api.md)
and [ADR 0028](./0028-the-app-shell-draws-the-page-frame-and-reads-early.md).

## Context

Each page read the Pages API through its own loader: a fetch per mount, its
answer kept in the page's Model. A revisit showed the placeholder again, a
refresh behind the page had no shared shape, and nothing was cleared in one
place when the browser signed out. The Shell was served on every visit, so a
page needed the network before it could draw anything.

## Decision

- **One Replica Single per page.** `pages/reads.ts` makes one
  `Replica.single` for each page of the Pages API, keyed by the page's query,
  all under one group, `PagesGroup`. A page reads it through `data`. A
  Redirect is the read's failure `Redirected`; the page leaves on it without
  drawing anything, and Home's Redirect also clears the group. A failed
  request is `Unreached`, offline or not.
- **Only Home is kept on the device.** Home's answer is the browser's own
  Accounts and sign-ins: it is kept in IndexedDB under `auth-pages`, so a
  later visit draws it at once and reads again behind it. Signing out,
  revoking this browser's own sign-in and Home's Redirect clear the group.
  Login, Error, Consent and Device are kept in memory only: a consent
  request and a device code are signed for one visit.
- **A page shows one of four things.** `shownOf` turns a read into what the
  page draws: the placeholder (`Pending`, and while a Redirect leaves); the
  error, with Try again, when nothing is known; the page; or the page with a
  quiet bar at the top while it is read again, and a notice with Try again
  when that read fails. A copy kept for other Accounts than the ones the app
  last saw is not drawn.
- **The pages are a PWA.** Kabuki's PWA precaches the Shell, its assets and
  the icons, and answers every navigation with the Shell. `/api/`,
  `/pages/api/`, `/.well-known/` and `/oauth2/` are never answered or kept by
  the Service Worker; the Pages API's answers stay `no-store`. The Auth
  Worker names the manifest and the installed title for the Brand.
- **A newer version applies itself soon.** The Service Worker checks for a
  new version every 15 minutes. A newer one shows "A newer version of this
  page is ready" with Reload, and applies itself as soon as the tab is
  hidden, so a fix to these pages does not wait for the User.
- **Nothing is answered offline.** Consent and Device disable their buttons
  while offline, and say so. Opened offline, a page with nothing kept shows
  "You're offline" and reads again once back online.

## Consequences

- A revisit of Home draws the last answer before any request. Other pages
  draw the placeholder until the Pages API answers, as before.
- `@kestack/replica-toolkit` and `@tanstack/db` are optional peer
  dependencies of `@kestack/auth-toolkit`, used only by the pages. The pages'
  code grows by about 100 KB gzipped, most of it `@tanstack/db`.
- After a reload, or an account switch in another tab, Home may show the
  kept copy for a moment, with the bar, until the new answer lands.
- A Shell kept by an old Service Worker can run for up to one check before
  the update shows, and until the tab is hidden or reloaded after that.
