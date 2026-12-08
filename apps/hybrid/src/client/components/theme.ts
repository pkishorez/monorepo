import { createTheme } from '@kestack/web-platform/ui/foundations';

/*
 * The site's theme, from the new UI's foundations: kept in the `kui-theme`
 * cookie and put on `<html>` as `data-ui-theme` before the first paint, by
 * its `Script` in the Document's head. A static page is cached for
 * everyone, so the theme is read from the cookie in the browser, never
 * drawn by the server. With nothing kept, dark. On kishore.app the cookie
 * is the whole domain's, shared with the docs, kabuki start and the console, which
 * know light and dark: the site switches between those two only. One
 * kept for this site alone would sit beside it under the same name, and
 * a pick would be read back from the other one.
 */
const cookieDomain =
  typeof location === 'undefined'
    ? undefined
    : location.hostname.endsWith('.kishore.app')
      ? 'kishore.app'
      : location.hostname.endsWith('.kishore.computer')
        ? 'kishore.computer'
        : undefined;

export const Theme = createTheme({
  cookie: 'kui-theme',
  cookieDomain,
  defaultTheme: 'dark',
});

/*
 * The Kabuki inspector and the devtools dock, which the demos embed, are
 * still drawn in the deprecated UI, whose dark colors hang off a `dark`
 * class on `<html>`. It follows the theme's scheme here, until they move.
 */
if (typeof document !== 'undefined') {
  const root = document.documentElement;
  const follow = () =>
    root.classList.toggle(
      'dark',
      getComputedStyle(root).colorScheme.includes('dark'),
    );
  new MutationObserver(follow).observe(root, {
    attributes: true,
    attributeFilter: ['data-ui-theme'],
  });
  follow();
}
