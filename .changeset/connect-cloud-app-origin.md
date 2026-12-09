---
'@kestack/connect-cloud': patch
---

Cloud refuses the Hub's calls (`/rpc/app`) from a Plugin UI's origin, with 403. A Plugin UI could otherwise act as the User through their cookie. A Plugin UI still reaches Cloud through its one call, at `/rpc/reach`.
