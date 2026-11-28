---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
---

The Cloud API answers under `/rpc`: the Heartbeat at `/rpc/heartbeat` and the App's calls at `/rpc/app`, so the App's pages can share the Worker's origin. `@kestack/connect-cloud/app` exports `APP_PATH` in place of `RPC_PATH`. A `ke-connect` older than this one reaches nothing at the old `/heartbeat`.
