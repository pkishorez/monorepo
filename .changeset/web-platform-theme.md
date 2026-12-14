---
'@kestack/web-platform': patch
'@kestack/connect-cloud': patch
'@kestack/connect-hub': patch
---

The theme has its own subpaths, and every page and frame on a site follows one pick.

- `@kestack/web-platform/theme` holds `createTheme` for a React app. `@kestack/web-platform/theme/script` holds `themeScript`, the same theme for any page with no React, such as one a Worker writes.
- The head script now keeps the theme for the page's whole life. It reads the pick from the cookie and follows picks made in other tabs and apps on the site. Inside a frame, it follows the parent page's theme from any origin and passes every change on to its own frames.
- The pick is always kept in the `kui-theme` cookie, on the site's own domain, which is found automatically. Connect now shares it with the other apps.

**Breaking**

- `createTheme` moves from `ui/foundations` to `theme`, and takes only `defaultTheme`. Drop `cookie` and `cookieDomain`.
- `schemeOf` stays in `ui/foundations`.
