import {
  type PageState,
  type Theme,
  zeroInsets,
} from '@kestack/connect-host-contract';
import {
  THEME_ATTRIBUTE,
  THEMES,
  schemeOf,
  setKeyboard,
  type Theme as Look,
} from '@kestack/web-platform/ui/foundations';
import { applyInsets } from './host.js';

const FRAMED_ATTRIBUTE = 'data-framed';

const KEPT_THEME = 'connect:theme';

const DARK = '(prefers-color-scheme: dark)';

const isLook = (name: unknown): name is Look => THEMES.includes(name as Look);

const kept = (): Look | null => {
  try {
    const name = globalThis.localStorage?.getItem(KEPT_THEME);
    return isLook(name) ? name : null;
  } catch {
    return null;
  }
};

const keep = (name: Look) => {
  try {
    globalThis.localStorage?.setItem(KEPT_THEME, name);
  } catch {}
};

const system = (): Theme =>
  globalThis.matchMedia?.(DARK).matches === true ? 'dark' : 'light';

const lookOf = ({
  theme,
  themeName,
}: Pick<PageState, 'theme' | 'themeName'>): Look =>
  isLook(themeName) && schemeOf(themeName) === theme ? themeName : theme;

const showTheme = (look: Look): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (root.getAttribute(THEME_ATTRIBUTE) !== look)
    root.setAttribute(THEME_ATTRIBUTE, look);
  root.style.colorScheme = schemeOf(look);
};

export const applyPage = (page: PageState): void => {
  applyInsets(page.insets, page.screen);
  setKeyboard(page.keyboard ?? 0);
  const look = lookOf(page);
  showTheme(look);
  keep(look);
};

export const prepareDocument = (title: string): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const framed = globalThis.parent !== globalThis.window;
  root.toggleAttribute(FRAMED_ATTRIBUTE, framed);
  if (framed) applyInsets(zeroInsets);
  if (document.title === '') document.title = title;
  if (!isLook(root.getAttribute(THEME_ATTRIBUTE)))
    showTheme(kept() ?? system());
};
