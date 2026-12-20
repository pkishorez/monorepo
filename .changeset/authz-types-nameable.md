---
'@kestack/auth-toolkit': patch
'@kestack/rpc-toolkit': patch
'@kestack/plugin-accounts': patch
---

A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.
