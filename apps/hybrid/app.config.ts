import { defineDesktop } from '@kestack/desktop-platform/config';
import { defineMobile } from '@kestack/mobile-platform/config';
import { defineApp } from '@kestack/web-platform/config';

export default defineApp({
  id: 'app.kishore.hybrid',
  name: 'Hybrid',
  url: 'https://hybrid.kishore.app',
  mobile: defineMobile({ build: 3 }),
  desktop: defineDesktop({ build: 3 }),
});
