---
'auth-worker': patch
---

Under `alchemy dev`, Vite's own CORS is off, so a preflight from an app such as Connect reaches the Auth Worker, which trusts it, instead of being refused by Vite.
