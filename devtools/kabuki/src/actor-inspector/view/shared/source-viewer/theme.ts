import githubLight from '@shikijs/themes/github-light';
import type { ThemeRegistration } from 'shiki/core';

export const THEME = 'github';

const variable = (at: number, part: 'foreground' | 'background') =>
  `var(--shiki-${at}${part === 'background' ? '-bg' : ''})`;

export const theme: ThemeRegistration = {
  ...githubLight,
  name: THEME,
  fg: 'inherit',
  bg: 'transparent',
  colors: {
    ...githubLight.colors,
    'editor.foreground': 'inherit',
    'editor.background': 'transparent',
  },
  tokenColors: (githubLight.tokenColors ?? []).map((rule, at) => ({
    ...rule,
    settings: {
      ...rule.settings,
      ...(rule.settings.foreground && {
        foreground: variable(at, 'foreground'),
      }),
      ...(rule.settings.background && {
        background: variable(at, 'background'),
      }),
    },
  })),
};
