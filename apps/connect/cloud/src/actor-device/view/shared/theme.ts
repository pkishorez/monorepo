import { createTheme } from '@kestack/web-platform/ui/foundations';

const cookieDomain =
  typeof location === 'undefined'
    ? undefined
    : location.hostname.endsWith('.kishore.app')
      ? 'kishore.app'
      : location.hostname.endsWith('.kishore.computer')
        ? 'kishore.computer'
        : undefined;

export const Theme = createTheme({ cookieDomain, defaultTheme: 'dark' });
