---
'@kestack/web-platform': patch
---

The theme is kept in local storage as well as the cookie, and the script in the head reads either before the first paint, so a pick sticks where the web view keeps no cookies, such as a Capacitor app on iOS.
