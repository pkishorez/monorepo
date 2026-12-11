import { createTheme } from '@kestack/web-platform/theme';

export const Theme = createTheme({ defaultTheme: 'dark' });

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

const packedArgb = (color: string): number => {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return (0xff << 24) | (red << 16) | (green << 8) | blue | 0;
};

const DEPRECATED_UI_DARK_CLASS = 'dark';

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  const bars = themeBars();
  const followTheme = () => {
    const dark = getComputedStyle(root).colorScheme.includes('dark');
    root.classList.toggle(DEPRECATED_UI_DARK_CLASS, dark);
    const background = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    )?.content;
    if (bars && background) {
      void bars.paint({ background: packedArgb(background), dark });
    }
  };
  new MutationObserver(followTheme).observe(root, {
    attributes: true,
    attributeFilter: ['data-ui-theme'],
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener(
    'change',
    followTheme,
  );
  followTheme();
}
