import {
  THEME_ATTRIBUTE,
  schemeOf,
} from '@kestack/web-platform/ui/foundations';
import type { Theme } from '@kestack/web-platform/ui/foundations';

/*
 * Light or dark, as the page has it: the scheme of the theme on `<html>`,
 * watched so a switch reaches the field at once. The field fades its
 * colours across on its own.
 */

export type ThemeWatch = {
  readonly dark: () => boolean;
  readonly dispose: () => void;
};

export function watchTheme(): ThemeWatch {
  const root = document.documentElement;
  const read = () => {
    const theme = root.getAttribute(THEME_ATTRIBUTE) as Theme | null;
    return theme !== null && schemeOf(theme) === 'dark';
  };
  let dark = read();
  const observer = new MutationObserver(() => {
    dark = read();
  });
  observer.observe(root, {
    attributes: true,
    attributeFilter: [THEME_ATTRIBUTE],
  });
  return { dark: () => dark, dispose: () => observer.disconnect() };
}
