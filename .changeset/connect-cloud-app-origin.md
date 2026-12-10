---
'@kestack/connect-cloud': patch
---

Cloud refuses the Hub's calls (`/rpc/app`) from a Plugin door's origin, with 403. A Plugin UI could otherwise act as the User through their cookie. A Plugin UI reaches its Computers only through its own door's `/c/<computer>/…`.
