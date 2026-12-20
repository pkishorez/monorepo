import type {
  LiveStatusTheme,
  LiveStatusThemeName,
} from '../contract/index.ts';

export const LIVE_STATUS_THEMES: Readonly<
  Record<LiveStatusThemeName, LiveStatusTheme>
> = {
  light: {
    name: 'light',
    scheme: 'light',
    accent: '#262626',
    lockBackground: '#ffffff',
    lockForeground: '#1f1f1f',
    lockMuted: '#737373',
    lockSurface: '#f4f4f4',
    islandAccent: '#f0f0f0',
  },
  dark: {
    name: 'dark',
    scheme: 'dark',
    accent: '#e5e5e5',
    lockBackground: '#262626',
    lockForeground: '#fafafa',
    lockMuted: '#a3a3a3',
    lockSurface: '#343434',
    islandAccent: '#ebebeb',
  },
  paper: {
    name: 'paper',
    scheme: 'light',
    accent: '#9b6446',
    lockBackground: '#fbf9f3',
    lockForeground: '#3b332b',
    lockMuted: '#786e63',
    lockSurface: '#f0ebe0',
    islandAccent: '#d9bfa3',
  },
  midnight: {
    name: 'midnight',
    scheme: 'dark',
    accent: '#5cc8e6',
    lockBackground: '#181e30',
    lockForeground: '#eef2f9',
    lockMuted: '#929eb8',
    lockSurface: '#232b42',
    islandAccent: '#7bd4ec',
  },
  forest: {
    name: 'forest',
    scheme: 'dark',
    accent: '#a8d46e',
    lockBackground: '#1c2922',
    lockForeground: '#ecf2e8',
    lockMuted: '#99ab9b',
    lockSurface: '#26362e',
    islandAccent: '#b4db7d',
  },
};

export const themeByName = (
  name: string | null | undefined,
): LiveStatusTheme => {
  switch (name) {
    case 'light':
    case 'dark':
    case 'paper':
    case 'midnight':
    case 'forest':
      return LIVE_STATUS_THEMES[name];
    default:
      return LIVE_STATUS_THEMES.dark;
  }
};
