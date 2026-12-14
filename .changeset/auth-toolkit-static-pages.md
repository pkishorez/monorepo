---
'@kestack/auth-toolkit': patch
'auth-worker': patch
---

The sign-in pages are a static Kabuki app on the new routing and Start: an App Shell whose Route Actors read the Auth Worker's Pages API, same-origin with the session cookie, and redirect in the browser. Login and Consent keep the OAuth query as the client sent it.
