import { createTheme } from '@kestack/web-platform/theme';

/*
 * The site's theme, from web-platform: kept in the `kui-theme` cookie on
 * the site's own domain, shared with every app on it, and put on `<html>`
 * as `data-ui-theme` before the first paint. With nothing kept, dark.
 * The other apps on the domain know light and dark: the site switches
 * between those two only.
 */
export const Theme = createTheme({ defaultTheme: 'dark' });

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
