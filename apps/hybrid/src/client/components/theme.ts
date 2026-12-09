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
/*
 * Inside the Android app, the status and navigation bars follow too: the
 * app's ThemeBars plugin paints them from the page's background, which
 * Android reads only as a packed ARGB number, never as `oklch()`.
 */
type ThemeBars = {
  paint(options: { background: number; dark: boolean }): Promise<void>;
};

const themeBars = (): ThemeBars | undefined => {
  const { Capacitor } = globalThis as {
    Capacitor?: { getPlatform(): string; Plugins: { ThemeBars?: ThemeBars } };
  };
  return Capacitor?.getPlatform() === 'android'
    ? Capacitor.Plugins.ThemeBars
    : undefined;
};

const argb = (color: string): number => {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return (0xff << 24) | (red << 16) | (green << 8) | blue | 0;
};

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  const bars = themeBars();
  const follow = () => {
    const dark = getComputedStyle(root).colorScheme.includes('dark');
    root.classList.toggle('dark', dark);
    const background = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    )?.content;
    if (bars && background) {
      void bars.paint({ background: argb(background), dark });
    }
  };
  new MutationObserver(follow).observe(root, {
    attributes: true,
    attributeFilter: ['data-ui-theme'],
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', follow);
  follow();
}
