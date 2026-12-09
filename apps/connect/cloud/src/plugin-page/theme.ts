import { createTheme } from '@kestack/web-platform/ui/foundations';

const ZONES = ['kishore.app', 'kishore.computer'];

const cookieDomain =
  typeof location === 'undefined'
    ? undefined
    : ZONES.find((zone) => location.hostname.endsWith(`.${zone}`));

export const Theme = createTheme({ cookieDomain, defaultTheme: 'dark' });
