# 27. The pages are a static app that reads the Pages API

Date: 2026-12-15

## Status

Accepted. Replaces [ADR 0006](./0006-auth-worker-is-a-start-app-that-serves-its-own-pages.md) in how the pages are drawn. Follows Kabuki's [ADR 0058](../../../../kabuki/docs/adr/0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md).

## Context

The pages were drawn by the Auth Worker on every request, each from a Loader that read this browser's Accounts from its cookies and could answer with a redirect. Kabuki no longer draws a request on a server: an app is an App Shell and static pages.

## Decision

The pages are a static Kabuki app. The build writes its App Shell, the same for every visitor, and the `worker` door still embeds it with its assets; the Worker answers every page path with it. Each page reads its data from the Worker's Pages API, one same-origin JSON GET per page under `/pages/api`, with the session cookie. The API does what the Loaders did: it reads in-process, decides where a page sends the browser instead (to Login, back to `return_to`, to an app under the Shared Cookie Domain) and answers that as `{ _tag: 'Redirect', to }`; the page follows it with `Router.replace`, or `location.assign` for another origin, before drawing anything but its placeholder. The forms POST to the same endpoints as before.

better-auth sends a signed authorization to `/login` and `/consent` as many query params. The pages' Routes keep only the params they name, so a script in the App Shell moves the signed ones into one `oauth` param before the app starts, and the API reads them from it.

## Consequences

- A first visit paints the placeholder, then the page, one request later. The title carries the brand once the page has read it.
- The App Shell holds nothing per visitor, so any cache may keep it; the Pages API is `no-store` and refuses another site.
- From source, the host serves the App Shell (`vite dev`, or Cloudflare's assets with the API paths sent to the Worker first); the built door serves it itself.
