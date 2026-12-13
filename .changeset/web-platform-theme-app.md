---
'@kestack/web-platform': patch
---

A page that is not a website, such as a phone app served from `capacitor://localhost`, now keeps its theme in local storage. iOS keeps cookies only for `http` and `https` pages, so there the theme was lost at once and went back to the default whenever the app was focused or shown again, such as after the Notification Center was pulled down. A website still keeps the theme in its cookie.
