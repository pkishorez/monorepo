---
'@kestack/kabuki': patch
---

In `vite dev`, Start draws pages in its own server environment, so it works beside a plugin that takes Vite's `ssr` environment, such as Cloudflare's: Auth's pages failed with "ssrLoadModule requires the 'ssr' environment to be a runnable environment". The App Shell it draws in dev now links the app's stylesheets, as a build does, so it no longer flashes unstyled while the page loads.
