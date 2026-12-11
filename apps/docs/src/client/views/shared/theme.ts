import { createTheme } from '@kestack/web-platform/theme';

export const Theme = createTheme({ defaultTheme: 'dark' });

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
