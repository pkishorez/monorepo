---
'@kestack/auth-toolkit': patch
---

**Minor**

- `signInForTests`, from `/worker/testing`, signs a User in on an Auth Worker running on this machine, skipping Google, and gives the cookies a browser would hold. It refuses an Auth Worker that is not on `localhost`. For local tests only: never import it from deployed code.
