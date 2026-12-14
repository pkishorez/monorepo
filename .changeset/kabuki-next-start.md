---
'@kestack/kabuki': patch
'@kestack/web-platform': patch
---

The next Start, at `@kestack/kabuki/next/start`: `Start.app` draws an App Shell and every static page with its Static Data at the build, from `Start.static` in `static.server.ts`, with a sitemap, `robots.txt` and `_headers`; `cloudflare()` draws pages on the CDN instead, with a revalidate endpoint. The PWA precaches `/_shell.html` with the assets and reads `/_data` stale-while-revalidate. Web-platform's `app/vite/next` and `app/document/next` put the Web Platform on it, and `Site` takes `assets: 'static' | 'worker-first'`.
