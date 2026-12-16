---
'@kestack/connect': patch
---

The Runtime installs in seconds: it bundles every dependency it can, so `npm ci` fetches only what cannot be bundled, the plugin build tools, `@opencode/sdk` and `cloudflared`. A first start installs about 480 MB, down from 1.5 GB, and never the Claude Code binary the Claude Agent SDK carries; ke-connect runs the `claude` you installed.
