---
'@kestack/connect-protocol': patch
'@kestack/connect-plugin': patch
'@kestack/connect-cloud': patch
'@kestack/connect-hub': patch
---

A Plugin page served by the phone reaches its door through the Hub. `FrameRpc` is renamed `HostRpc` and gains a streaming `Fetch`; the Hub's state gains `page` and `calls`. The kit makes every call to its door (RPC, Live lines, Files, links, its session) through its `Host`'s one `fetch`: direct on the web, relayed by the Hub when it says `relay` or when the page is a Local page. `Transports.over(fetch)` builds the Transport on any door-fetch. A Plugin door serves `/connect/bundle.json`, the Bundle of the Version it serves, and its native `index.html` beside it. See ADR 0060.
