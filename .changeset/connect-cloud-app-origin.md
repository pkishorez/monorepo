---
'@kestack/connect-cloud': patch
---

Connect Cloud refuses App API calls (`/rpc/app`) from a Plugin page's origin, with 403. A Plugin page, a User's own included, could otherwise act as the User through their cookie. Pages still reach Connect Cloud through the Reach API.
